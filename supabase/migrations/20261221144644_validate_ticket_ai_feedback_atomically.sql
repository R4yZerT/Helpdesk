drop policy if exists ia_feedback_update_validador on public.ticket_ia_feedback;
revoke update on public.ticket_ia_feedback from public, anon, authenticated;

create function public.validate_ticket_ai_feedback(
  p_ticket_id uuid,
  p_resultado text,
  p_mesa_id integer default null,
  p_categoria_id integer default null
)
returns public.ticket_ia_feedback
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  ticket public.tickets;
  feedback public.ticket_ia_feedback;
  mesa_final integer;
  categoria_final integer;
begin
  if p_resultado is distinct from 'confirmada' and p_resultado is distinct from 'corregida' then
    raise exception 'Resultado de validación inválido' using errcode = '22023';
  end if;

  perform 1 from public.profiles p
  where p.id = actor_id and p.activo and p.rol = 'tecnico'
  for share;
  if not found then
    raise exception 'Solo el técnico asignado y activo puede validar la sugerencia' using errcode = '42501';
  end if;

  select t.* into ticket from public.tickets t
  where t.id = p_ticket_id and t.tecnico_asignado_id = actor_id
  for update;
  if not found then
    raise exception 'Solo el técnico asignado y activo puede validar la sugerencia' using errcode = '42501';
  end if;

  select f.* into feedback from public.ticket_ia_feedback f
  where f.ticket_id = ticket.id
  for update;
  if not found or feedback.fuente not in ('beto', 'reglas') or feedback.sugerido_categoria_id is null then
    raise exception 'El ticket no tiene una sugerencia IA para validar' using errcode = '22023';
  end if;
  if feedback.estado <> 'pendiente' then
    raise exception 'La sugerencia ya fue validada' using errcode = 'PT409';
  end if;

  if p_resultado = 'confirmada' then
    if p_mesa_id is not null or p_categoria_id is not null then
      raise exception 'La confirmación no acepta cambios de clasificación' using errcode = '22023';
    end if;
    if ticket.categoria_id is distinct from feedback.sugerido_categoria_id
       or (feedback.sugerido_mesa_id is not null
         and ticket.mesa_id is distinct from feedback.sugerido_mesa_id) then
      raise exception 'La clasificación actual difiere de la sugerencia. Registra una corrección.'
        using errcode = '22023';
    end if;
    mesa_final := ticket.mesa_id;
    categoria_final := ticket.categoria_id;
  else
    perform 1 from public.mesas m where m.id = p_mesa_id and m.activa for share;
    if not found then
      raise exception 'Selecciona una mesa activa' using errcode = '22023';
    end if;
    perform 1 from public.ticket_categories c where c.id = p_categoria_id and c.activa for share;
    if not found then
      raise exception 'Selecciona una categoría activa' using errcode = '22023';
    end if;

    mesa_final := p_mesa_id;
    categoria_final := p_categoria_id;
    if ticket.mesa_id is distinct from mesa_final or ticket.categoria_id is distinct from categoria_final then
      update public.tickets t
      set mesa_id = mesa_final,
          categoria_id = categoria_final,
          tecnico_asignado_id = case when t.mesa_id = mesa_final then t.tecnico_asignado_id end
      where t.id = ticket.id;
    end if;
  end if;

  update public.ticket_ia_feedback f
  set estado = p_resultado,
      final_mesa_id = mesa_final,
      final_categoria_id = categoria_final,
      validado_por = actor_id,
      validado_en = pg_catalog.now()
  where f.ticket_id = ticket.id and f.estado = 'pendiente'
  returning f.* into feedback;
  if not found then
    raise exception 'No se pudo guardar la validación' using errcode = 'PT409';
  end if;
  return feedback;
end;
$$;

revoke all on function public.validate_ticket_ai_feedback(uuid, text, integer, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.validate_ticket_ai_feedback(uuid, text, integer, integer)
  to authenticated;
