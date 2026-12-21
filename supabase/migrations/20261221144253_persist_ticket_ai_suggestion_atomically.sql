-- Initial feedback is written only by the creation transaction.
drop policy if exists ia_feedback_insert_creador on public.ticket_ia_feedback;
revoke insert on public.ticket_ia_feedback from public, anon, authenticated;
grant select on public.ticket_ia_feedback to authenticated;

-- The optional parameters preserve existing six-argument calls.
drop function public.create_ticket_once(uuid, integer, integer, text, text, public.prioridad_ticket);

create function public.create_ticket_once(
  p_clave uuid,
  p_categoria_id integer,
  p_mesa_id integer,
  p_asunto text,
  p_descripcion text,
  p_prioridad public.prioridad_ticket,
  p_sugerido_categoria_id integer default null,
  p_sugerido_mesa_id integer default null,
  p_confianza numeric default null,
  p_fuente text default null
)
returns table (id uuid, numero integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  asunto_normalizado text := pg_catalog.btrim(p_asunto);
  descripcion_normalizada text := pg_catalog.btrim(p_descripcion);
  huella bytea;
  solicitud_previa private.ticket_creation_requests;
  ticket_creado record;
begin
  perform 1 from public.profiles p
  where p.id = actor_id and p.activo and p.rol <> 'administrador'
  for share;
  if not found then
    raise exception 'No autorizado para crear tickets' using errcode = '42501';
  end if;

  if p_clave is null then
    raise exception 'Se requiere la clave de creación' using errcode = '22023';
  end if;

  -- Priority is derived from the catalog. A retry keeps the initial priority.
  huella := pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.jsonb_build_array(
    p_categoria_id, p_mesa_id, asunto_normalizado, descripcion_normalizada
  )::text, 'UTF8'));

  -- Reserve the key before inserting the ticket, so duplicate requests do
  -- not trigger assignment, notifications, or history. A failed insert
  -- rolls back the reservation together with the rest of the transaction.
  insert into private.ticket_creation_requests (usuario_id, clave, solicitud)
  values (actor_id, p_clave, huella)
  on conflict (usuario_id, clave) do nothing;

  if not found then
    select r.* into strict solicitud_previa from private.ticket_creation_requests r
    where r.usuario_id = actor_id and r.clave = p_clave;
    if solicitud_previa.solicitud is distinct from huella then
      raise exception 'La clave de creación ya se usó con otros datos' using errcode = 'PT409';
    end if;
    return query select solicitud_previa.ticket_id, solicitud_previa.numero;
    return;
  end if;

  -- A replay returns above. Initial predictions are optional and immutable
  -- across retries even if inference arrives later or returns another result.
  if p_fuente is null then
    if p_sugerido_categoria_id is not null or p_sugerido_mesa_id is not null
       or p_confianza is not null then
      raise exception 'La sugerencia requiere una fuente' using errcode = '22023';
    end if;
  elsif p_fuente not in ('beto', 'reglas')
     or p_sugerido_categoria_id is null or p_confianza is null
     or p_confianza not between 0 and 1 then
    raise exception 'Sugerencia IA inválida' using errcode = '22023';
  end if;

  insert into public.tickets as t (usuario_id, categoria_id, mesa_id, asunto, descripcion, prioridad)
  values (actor_id, p_categoria_id, p_mesa_id, asunto_normalizado, descripcion_normalizada, p_prioridad)
  returning t.id, t.numero into ticket_creado;

  if p_fuente is not null then
    -- The INSERT trigger creates the pending row. Any failure here also
    -- rolls back the ticket, its initial assignment and the request key.
    update public.ticket_ia_feedback f
    set sugerido_categoria_id = p_sugerido_categoria_id,
        sugerido_mesa_id = p_sugerido_mesa_id,
        confianza = p_confianza,
        fuente = p_fuente
    where f.ticket_id = ticket_creado.id and f.estado = 'pendiente';
    if not found then
      raise exception 'No se encontró el feedback inicial del ticket';
    end if;
  end if;

  update private.ticket_creation_requests r
  set ticket_id = ticket_creado.id, numero = ticket_creado.numero
  where r.usuario_id = actor_id and r.clave = p_clave;

  return query select ticket_creado.id, ticket_creado.numero;
end;
$$;

revoke all on function public.create_ticket_once(uuid, integer, integer, text, text, public.prioridad_ticket, integer, integer, numeric, text)
  from public, anon, authenticated, service_role;
grant execute on function public.create_ticket_once(uuid, integer, integer, text, text, public.prioridad_ticket, integer, integer, numeric, text)
  to authenticated;
