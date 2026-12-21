-- Catalog reads used by the ticket form are filtered by existing RLS.
grant select on public.ticket_categories to authenticated;

create table private.ticket_creation_requests (
  usuario_id uuid not null references public.profiles(id) on delete cascade,
  clave uuid not null,
  solicitud bytea not null,
  ticket_id uuid references public.tickets(id) on delete cascade,
  numero integer,
  primary key (usuario_id, clave),
  check ((ticket_id is null) = (numero is null))
);

create index ticket_creation_requests_ticket_id_idx
  on private.ticket_creation_requests(ticket_id) where ticket_id is not null;

revoke all on private.ticket_creation_requests from public, anon, authenticated, service_role;

create function public.create_ticket_once(
  p_clave uuid,
  p_categoria_id integer,
  p_mesa_id integer,
  p_asunto text,
  p_descripcion text,
  p_prioridad public.prioridad_ticket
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

  insert into public.tickets as t (usuario_id, categoria_id, mesa_id, asunto, descripcion, prioridad)
  values (actor_id, p_categoria_id, p_mesa_id, asunto_normalizado, descripcion_normalizada, p_prioridad)
  returning t.id, t.numero into ticket_creado;

  update private.ticket_creation_requests r
  set ticket_id = ticket_creado.id, numero = ticket_creado.numero
  where r.usuario_id = actor_id and r.clave = p_clave;

  return query select ticket_creado.id, ticket_creado.numero;
end;
$$;

revoke all on function public.create_ticket_once(uuid, integer, integer, text, text, public.prioridad_ticket)
  from public, anon, authenticated, service_role;
grant execute on function public.create_ticket_once(uuid, integer, integer, text, text, public.prioridad_ticket)
  to authenticated;
