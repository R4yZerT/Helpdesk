-- Existing history has no request key. New imports reserve one per administrator.
alter table public.import_historico_log
  add column solicitud_id uuid,
  add column solicitud_huella bytea,
  add constraint import_historico_solicitud_unica unique (iniciado_por, solicitud_id);

drop policy if exists tickets_insert_admin_import on public.tickets;
drop policy if exists import_log_insert_admin on public.import_historico_log;
drop policy if exists import_log_select_admin on public.import_historico_log;
revoke select, insert, update, delete on public.import_historico_log from public, anon, authenticated;
grant select (id, archivo, filas_raw, filas_clean, filas_cuarentena, clases, creado_en, iniciado_por)
  on public.import_historico_log to authenticated;

create policy import_log_select_staff on public.import_historico_log
  for select to authenticated using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.activo and p.rol in ('jefe', 'administrador')
  ));

create function public.import_historical_tickets(
  p_solicitud_id uuid,
  p_archivo text,
  p_filas_raw integer,
  p_tickets jsonb
)
returns table (importacion_id uuid, filas_importadas integer, filas_en_cuarentena integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  archivo text := pg_catalog.btrim(p_archivo);
  total integer;
  clases_importadas integer;
  huella bytea;
  corrida public.import_historico_log;
begin
  perform 1 from public.profiles p
  where p.id = actor_id and p.activo and p.rol = 'administrador'
  for share;
  if not found then
    raise exception 'Solo un administrador activo puede importar tickets' using errcode = '42501';
  end if;

  if p_solicitud_id is null or archivo is null or archivo = '' or p_filas_raw is null
     or pg_catalog.jsonb_typeof(p_tickets) is distinct from 'array' then
    raise exception 'Datos de importación incompletos' using errcode = '22023';
  end if;
  total := pg_catalog.jsonb_array_length(p_tickets);
  if total = 0 or p_filas_raw < total then
    raise exception 'Cantidad de filas de importación inválida' using errcode = '22023';
  end if;

  select count(distinct t.categoria_id)::integer into clases_importadas
  from pg_catalog.jsonb_to_recordset(p_tickets) as t(categoria_id integer);
  huella := pg_catalog.sha256(pg_catalog.convert_to(
    pg_catalog.jsonb_build_array(archivo, p_filas_raw, p_tickets)::text, 'UTF8'));

  -- The log row reserves the key. An error in the ticket insert rolls it back.
  insert into public.import_historico_log as l (
    archivo, filas_raw, filas_clean, filas_cuarentena, clases,
    iniciado_por, solicitud_id, solicitud_huella
  ) values (
    archivo, p_filas_raw, total, p_filas_raw - total, clases_importadas,
    actor_id, p_solicitud_id, huella
  )
  on conflict on constraint import_historico_solicitud_unica do nothing
  returning l.* into corrida;

  if not found then
    select l.* into strict corrida from public.import_historico_log l
    where l.iniciado_por = actor_id and l.solicitud_id = p_solicitud_id;
    if corrida.solicitud_huella is distinct from huella then
      raise exception 'La clave de importación ya se usó con otros datos' using errcode = 'PT409';
    end if;
    return query select corrida.id, corrida.filas_clean, corrida.filas_cuarentena;
    return;
  end if;

  insert into public.tickets (usuario_id, mesa_id, categoria_id, asunto, descripcion, prioridad, estado, creado_en)
  select actor_id, t.mesa_id, t.categoria_id, t.asunto, t.descripcion, 'media', 'abierto',
    coalesce(t.creado_en, pg_catalog.now())
  from pg_catalog.jsonb_to_recordset(p_tickets) as t(
    mesa_id integer, categoria_id integer, asunto text, descripcion text, creado_en timestamptz
  );

  return query select corrida.id, corrida.filas_clean, corrida.filas_cuarentena;
end;
$$;

revoke all on function public.import_historical_tickets(uuid, text, integer, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.import_historical_tickets(uuid, text, integer, jsonb)
  to authenticated;
