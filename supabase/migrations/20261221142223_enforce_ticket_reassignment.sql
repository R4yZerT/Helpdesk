-- The screens need the mesa catalog. Existing RLS governs the rows.
grant select on public.mesas to authenticated;

-- Enforce the destination for every actual change of mesa or technician.
create function public.check_ticket_assignment_destination()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.tecnico_asignado_id is null then
    return new;
  end if;

  -- Keep the destination profile stable until the ticket change commits.
  perform 1 from public.profiles p
  where p.id = new.tecnico_asignado_id
    and p.rol = 'tecnico' and p.activo and p.mesa_id = new.mesa_id
  for share;
  if not found then
    raise exception 'El destino debe ser un técnico activo de la mesa destino' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.check_ticket_assignment_destination() from public, anon, authenticated, service_role;

create trigger tickets_validate_assignment_destination
before update of mesa_id, tecnico_asignado_id on public.tickets
for each row
when (new.mesa_id is distinct from old.mesa_id
   or new.tecnico_asignado_id is distinct from old.tecnico_asignado_id)
execute function public.check_ticket_assignment_destination();

-- A technician may lose RLS visibility once a ticket leaves their queue.
-- Check authority against the locked old row before applying the change.
create function public.reassign_ticket(
  p_ticket_id uuid,
  p_tecnico_id uuid default null,
  p_mesa_id integer default null
)
returns public.tickets
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  actor_role public.rol_usuario;
  ticket public.tickets;
begin
  select p.rol into actor_role
  from public.profiles p
  where p.id = actor_id and p.activo and p.rol in ('tecnico', 'jefe', 'administrador')
  for share;

  select t.* into ticket from public.tickets t
  where t.id = p_ticket_id
    and (actor_role in ('jefe', 'administrador')
      or (actor_role = 'tecnico' and t.tecnico_asignado_id = actor_id))
  for update;

  if not found then
    raise exception 'No autorizado para reasignar este ticket' using errcode = '42501';
  end if;

  if ticket.mesa_id = coalesce(p_mesa_id, ticket.mesa_id)
     and ticket.tecnico_asignado_id is not distinct from p_tecnico_id then
    return ticket;
  end if;

  update public.tickets t
  set mesa_id = coalesce(p_mesa_id, ticket.mesa_id),
      tecnico_asignado_id = p_tecnico_id
  where t.id = ticket.id
  returning t.* into ticket;
  return ticket;
end;
$$;

revoke all on function public.reassign_ticket(uuid, uuid, integer) from public, anon, authenticated, service_role;
grant execute on function public.reassign_ticket(uuid, uuid, integer) to authenticated;
