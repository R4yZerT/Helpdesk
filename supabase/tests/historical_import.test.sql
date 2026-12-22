begin;
select plan(10);

create temporary table import_fixture as
select gen_random_uuid() as admin_id, gen_random_uuid() as requester_id,
       gen_random_uuid() as request_id, gen_random_uuid() as failed_id,
       (select min(id) from public.mesas) as mesa_id,
       (select min(id) from public.ticket_categories) as categoria_id;
grant select on import_fixture to authenticated;

insert into auth.users (id, email, raw_user_meta_data)
select id, id || '@import-test.local', '{"full_name":"Import test"}'
from import_fixture f
cross join lateral unnest(array[f.admin_id, f.requester_id]) as id;

update public.profiles p set rol = 'administrador'
from import_fixture f where p.id = f.admin_id;

create temporary view import_payload as
select f.*, jsonb_build_array(
    jsonb_build_object('mesa_id', mesa_id, 'categoria_id', categoria_id,
      'asunto', 'Histórico válido uno', 'descripcion', 'Primer ticket histórico de prueba',
      'usuario_id', requester_id, 'creado_en', '2026-02-03T00:00:00Z'),
    jsonb_build_object('mesa_id', mesa_id, 'categoria_id', categoria_id,
      'asunto', 'Histórico válido dos', 'descripcion', 'Segundo ticket histórico de prueba')
  ) as tickets
from import_fixture f;
grant select on import_payload to authenticated;

select ok(
  not has_function_privilege('anon', 'public.import_historical_tickets(uuid,text,integer,jsonb)', 'EXECUTE')
  and not has_any_column_privilege('authenticated', 'public.import_historico_log', 'INSERT')
  and not has_column_privilege('authenticated', 'public.import_historico_log', 'solicitud_huella', 'SELECT'),
  'la bitácora bloquea escrituras directas y protege la huella interna'
);

select set_config('request.jwt.claim.sub', requester_id::text, true) from import_fixture;
set local role authenticated;
select throws_ok(
  format('select public.import_historical_tickets(%L, %L, 2, %L)', request_id, 'tickets.csv', tickets),
  '42501', 'Solo un administrador activo puede importar tickets',
  'un solicitante no puede importar'
) from import_payload;
reset role;

select set_config('request.jwt.claim.sub', admin_id::text, true) from import_fixture;
set local role authenticated;
select results_eq(
  $$ select filas_importadas, filas_en_cuarentena from import_payload f cross join lateral
     public.import_historical_tickets(f.request_id, 'tickets.csv', 3, f.tickets) $$,
  $$ values (2, 1) $$,
  'la RPC devuelve el total importado y la cuarentena'
);
select results_eq(
  $$ select importacion_id from import_payload f cross join lateral
     public.import_historical_tickets(f.request_id, 'tickets.csv', 3, f.tickets) $$,
  $$ select id from public.import_historico_log where archivo = 'tickets.csv' $$,
  'el administrador puede leer la bitácora y el reintento devuelve la misma corrida'
);
select throws_ok(
  format('select public.import_historical_tickets(%L, %L, 3, %L)', request_id, 'diferente.csv', tickets),
  'PT409', 'La clave de importación ya se usó con otros datos',
  'la clave no admite un contenido distinto'
) from import_payload;
reset role;

select is(
  (select count(*) from public.tickets t join import_fixture f on t.usuario_id = f.admin_id
   where t.asunto in ('Histórico válido uno', 'Histórico válido dos')), 2::bigint,
  'el actor proviene de Auth y el reintento no duplica tickets'
);
select ok(
  exists (select 1 from public.import_historico_log l join import_fixture f on l.iniciado_por = f.admin_id
    where l.solicitud_id = f.request_id and l.filas_raw = 3 and l.filas_clean = 2
      and l.filas_cuarentena = 1 and l.clases = 1)
  and exists (select 1 from public.tickets t join import_fixture f on t.usuario_id = f.admin_id
    where t.asunto = 'Histórico válido uno' and t.creado_en = timestamptz '2026-02-03T00:00:00Z'),
  'la bitácora coincide con los tickets y se conserva la fecha histórica'
);

set local role authenticated;
select throws_ok(
  format('select public.import_historical_tickets(%L, %L, 2, %L)', failed_id, 'fallo.csv',
    jsonb_set(jsonb_set(tickets, '{0,asunto}', '"Histórico con fallo uno"'),
      '{1,categoria_id}', '2147483647')),
  '23503', null,
  'una categoría inválida aborta el lote'
) from import_payload;
reset role;
select ok(
  not exists (select 1 from public.tickets where asunto = 'Histórico con fallo uno')
  and not exists (select 1 from public.import_historico_log where archivo = 'fallo.csv'),
  'se revierten los tickets y la reserva de bitácora'
);

update public.profiles p set activo = false
from import_fixture f where p.id = f.admin_id;
set local role authenticated;
select throws_ok(
  format('select public.import_historical_tickets(%L, %L, 2, %L)', failed_id, 'fallo.csv', tickets),
  '42501', 'Solo un administrador activo puede importar tickets',
  'un administrador inactivo pierde acceso a la RPC'
) from import_payload;

select * from finish();
rollback;
