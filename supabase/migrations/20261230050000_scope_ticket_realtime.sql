-- RF-05/16. La misma visibilidad para REST, Realtime y agregados.
alter table public.tickets enable row level security;
revoke all on public.tickets from public, anon;
revoke delete, truncate, trigger, references on public.tickets from authenticated;
drop policy if exists tickets_select_own on public.tickets;
drop policy if exists tickets_select_asignado on public.tickets;
drop policy if exists tickets_select_jefe_admin on public.tickets;

create policy tickets_select_active_scope on public.tickets for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid()) and p.activo and (
    tickets.usuario_id = p.id
    or (p.rol = 'tecnico' and tickets.tecnico_asignado_id = p.id and p.mesa_id = tickets.mesa_id)
    or (p.rol in ('jefe','administrador') and (p.mesa_id is null or p.mesa_id = tickets.mesa_id))
  )
));

-- Los agregados anteriores eludían RLS incluso con filtros vacíos.
alter function public.dashboard_snapshot_filtrado(timestamptz,timestamptz,int[],int,public.estado_ticket,public.prioridad_ticket,uuid) security invoker;
alter function public.dashboard_por_estado(timestamptz,timestamptz,int[],int) security invoker;
alter function public.dashboard_por_prioridad(timestamptz,timestamptz,int[],int) security invoker;
alter function public.dashboard_evolucion(int,int[],int) security invoker;
alter function public.dashboard_carga_horaria(timestamptz,timestamptz,int[]) security invoker;
alter function public.dashboard_picos_prediccion(int,int[],int) security invoker;
alter function public.dashboard_picos_resumen(int,int[]) security invoker;
alter function public.dashboard_patrones_categoria(int,int[]) security invoker;

-- Evitar que una reasignación lea y devuelva una fila ajena.
create or replace function public.reassign_ticket(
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
  actor_mesa integer;
  ticket public.tickets;
begin
  select p.rol, p.mesa_id into actor_role, actor_mesa
  from public.profiles p
  where p.id = actor_id and p.activo and p.rol in ('tecnico', 'jefe', 'administrador')
  for share;

  select t.* into ticket from public.tickets t
  where t.id = p_ticket_id
    and (actor_mesa = t.mesa_id or (actor_mesa is null and actor_role in ('jefe','administrador')))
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

-- La publicación existente también contiene notificaciones. No sustituirla.
do $$
begin
  if not exists (select from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select from pg_publication_tables where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'tickets') then
    alter publication supabase_realtime add table public.tickets;
  end if;
end $$;
