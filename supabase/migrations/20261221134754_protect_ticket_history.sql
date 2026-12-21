-- The existing SELECT policy still filters rows using puede_ver_ticket.
-- API roles may read according to their privileges but can never write audit rows.
drop policy if exists ticket_estados_insert on public.ticket_estados;
revoke all privileges on table public.ticket_estados from public, anon, authenticated, service_role;
revoke all privileges on sequence public.ticket_estados_id_seq from public, anon, authenticated, service_role;
grant select on table public.ticket_estados to authenticated, service_role;

-- This trigger executes inside the ticket mutation. A failed mutation also
-- rolls back its audit rows. The caller's JWT supplies the actor.
create or replace function public.ticket_cambio_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
begin
  -- Cambio de estado -> historial con estado_anterior/nuevo
  if new.estado is distinct from old.estado then
    insert into public.ticket_estados (ticket_id, tipo_evento, estado_anterior, estado_nuevo, usuario_id, comentario)
    values (new.id, 'estado', old.estado, new.estado, actor_id, null);
  end if;

  -- Cambio de responsable -> historial con tecnico_de/para (E9)
  if new.tecnico_asignado_id is distinct from old.tecnico_asignado_id then
    insert into public.ticket_estados (ticket_id, tipo_evento, tecnico_de, tecnico_para, usuario_id, comentario)
    values (new.id, 'asignacion', old.tecnico_asignado_id, new.tecnico_asignado_id, actor_id, null);
  end if;

  -- Cambio de dependencia -> historial con mesa_de/para y quién lo hizo
  if new.mesa_id is distinct from old.mesa_id then
    insert into public.ticket_estados (ticket_id, tipo_evento, mesa_de, mesa_para, usuario_id, comentario)
    values (new.id, 'asignacion', old.mesa_id, new.mesa_id, actor_id, null);
  end if;

  -- Cambio de categoría -> historial con categoria_de/para y quién lo hizo
  if new.categoria_id is distinct from old.categoria_id then
    insert into public.ticket_estados (ticket_id, tipo_evento, categoria_de, categoria_para, usuario_id, comentario)
    values (new.id, 'asignacion', old.categoria_id, new.categoria_id, actor_id, null);
  end if;

  -- Fecha de resolución (RF-11): fijar al resolver, limpiar al reabrir
  if new.estado in ('solucionado', 'cerrado') then
    if new.fecha_resolucion is null then
      new.fecha_resolucion := now();
    end if;
  elsif old.estado in ('solucionado', 'cerrado') then
    -- Reapertura (p. ej. solucionado→devuelto): la fecha vieja ya no vale
    new.fecha_resolucion := null;
  end if;

  new.actualizado_en := now();
  return new;
end;
$$;

revoke execute on function public.ticket_cambio_trigger() from public, anon, authenticated, service_role;
