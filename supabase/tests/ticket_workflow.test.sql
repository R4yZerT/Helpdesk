begin;

select plan(51);

create temporary table workflow_fixture (
  requester_id uuid not null,
  other_user_id uuid not null,
  technician_a uuid not null,
  technician_b uuid not null,
  mesa_id int not null,
  categoria_id int not null,
  ticket_a uuid,
  ticket_b uuid
);
grant select, update on workflow_fixture to authenticated;

insert into workflow_fixture (requester_id, other_user_id, technician_a, technician_b, mesa_id, categoria_id)
select gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(),
  (select id from public.mesas order by id limit 1),
  (select id from public.ticket_categories order by id limit 1);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
select id, 'authenticated', 'authenticated', id || '@workflow-test.local', '',
  now(), '{"full_name":"Workflow test"}', now(), now()
from workflow_fixture
cross join lateral unnest(array[requester_id, other_user_id, technician_a, technician_b]) as id;

update public.profiles p
set rol = 'tecnico', mesa_id = f.mesa_id, activo = true
from workflow_fixture f
where p.id in (f.technician_a, f.technician_b);

update public.profiles p
set rol = 'usuario', mesa_id = f.mesa_id, activo = true
from workflow_fixture f
where p.id in (f.requester_id, f.other_user_id);

select set_config('request.jwt.claim.sub', requester_id::text, true)
from workflow_fixture;
set local role authenticated;

with inserted as (
  select ticket.id from workflow_fixture f
  cross join lateral public.create_ticket_once(
    gen_random_uuid(), f.categoria_id, f.mesa_id, 'Integration ticket one',
    'Integration test description for automatic assignment', 'critica'
  ) ticket
)
update workflow_fixture set ticket_a = inserted.id from inserted;

with inserted as (
  select ticket.id from workflow_fixture f
  cross join lateral public.create_ticket_once(
    gen_random_uuid(), f.categoria_id, f.mesa_id, 'Integration ticket two',
    'Integration test description for workload balancing', 'critica'
  ) ticket
)
update workflow_fixture set ticket_b = inserted.id from inserted;

reset role;

select ok(
  (select t.tecnico_asignado_id is not null
    and p.rol = 'tecnico' and p.activo and p.mesa_id = f.mesa_id
   from workflow_fixture f
   join public.tickets t on t.id = f.ticket_a
   join public.profiles p on p.id = t.tecnico_asignado_id),
  'ticket insertado se asigna a técnico activo de la misma mesa'
);

select isnt(
  (select tecnico_asignado_id from public.tickets t join workflow_fixture f on t.id = f.ticket_a),
  (select tecnico_asignado_id from public.tickets t join workflow_fixture f on t.id = f.ticket_b),
  'la carga ponderada distribuye tickets consecutivos entre técnicos'
);

select set_config('request.jwt.claim.sub', requester_id::text, true)
from workflow_fixture;
set local role authenticated;
select throws_ok(
  format(
    'insert into public.tickets (usuario_id, mesa_id, categoria_id, asunto, descripcion, prioridad) values (%L, %s, %s, %L, %L, %L)',
    requester_id, mesa_id, categoria_id, 'Alta directa rechazada',
    'La creación normal debe usar create_ticket_once', 'media'
  ),
  '42501', 'new row violates row-level security policy for table "tickets"',
  'el solicitante no puede crear un ticket por inserción directa'
)
from workflow_fixture;

select throws_ok(
  format(
    'insert into public.tickets (usuario_id, mesa_id, categoria_id, asunto, descripcion, prioridad, tecnico_asignado_id) values (%L, %s, %s, %L, %L, %L, %L)',
    requester_id, mesa_id, categoria_id, 'Manual assignment rejected',
    'This ticket must not accept a client selected technician', 'alta', technician_a
  ),
  '42501',
  'La asignación inicial del técnico es automática',
  'cliente no puede elegir el técnico inicial'
)
from workflow_fixture;
reset role;

select set_config('request.jwt.claim.sub', t.tecnico_asignado_id::text, true)
from public.tickets t join workflow_fixture f on t.id = f.ticket_a;
set local role authenticated;
update public.tickets t
set estado = 'cerrado', solucion_aplicada = 'Integration solution completed'
from workflow_fixture f
where t.id = f.ticket_a;
reset role;

select is(
  (select estado::text from public.tickets t join workflow_fixture f on t.id = f.ticket_a),
  'cerrado',
  'el técnico asignado puede cerrar el ticket'
);

select set_config('request.jwt.claim.sub', other_user_id::text, true)
from workflow_fixture;
set local role authenticated;
update public.tickets t
set estado = 'devuelto'
from workflow_fixture f
where t.id = f.ticket_a;
reset role;

select is(
  (select estado::text from public.tickets t join workflow_fixture f on t.id = f.ticket_a),
  'cerrado',
  'otro solicitante no puede reabrir un ticket ajeno'
);

select set_config('request.jwt.claim.sub', t.tecnico_asignado_id::text, true)
from public.tickets t join workflow_fixture f on t.id = f.ticket_a;
set local role authenticated;
select throws_ok(
  format('update public.tickets set estado = %L where id = %L', 'devuelto', ticket_a),
  '42501', 'Solo el solicitante puede reabrir su ticket cerrado',
  'el técnico asignado no puede reabrir un ticket ajeno'
)
from workflow_fixture;
reset role;

update public.profiles p
set rol = 'administrador'
from workflow_fixture f
where p.id = f.other_user_id;

select set_config('request.jwt.claim.sub', other_user_id::text, true)
from workflow_fixture;
set local role authenticated;
select throws_ok(
  format('update public.tickets set estado = %L where id = %L', 'devuelto', ticket_a),
  '42501', 'Solo el solicitante puede reabrir su ticket cerrado',
  'el administrador activo no puede reabrir un ticket ajeno'
)
from workflow_fixture;
reset role;

create temporary table ticket_before_reopen as
select t.*
from public.tickets t join workflow_fixture f on t.id = f.ticket_a;

select set_config('request.jwt.claim.sub', requester_id::text, true)
from workflow_fixture;
set local role authenticated;
select throws_ok(
  format('update public.tickets set estado = %L, solucion_aplicada = %L where id = %L',
    'devuelto', 'Solución modificada', ticket_a),
  '42501', 'La reapertura solo puede cambiar el estado',
  'el solicitante no puede cambiar la solución durante la reapertura'
)
from workflow_fixture;

select throws_ok(
  format('update public.tickets set estado = %L, tecnico_asignado_id = null where id = %L',
    'devuelto', ticket_a),
  '42501', 'La reapertura solo puede cambiar el estado',
  'el solicitante no puede cambiar la asignación durante la reapertura'
)
from workflow_fixture;
reset role;

select set_config('request.jwt.claim.sub', requester_id::text, true)
from workflow_fixture;
set local role authenticated;
insert into public.ticket_satisfaccion (
  ticket_id, usuario_id, calidad_servicio, tiempo_respuesta, comunicacion, solucion_resolvio
)
select ticket_a, requester_id, 5, 4, 5, 5 from workflow_fixture;

select throws_ok(
  format(
    'insert into public.ticket_satisfaccion (ticket_id, usuario_id, calidad_servicio, tiempo_respuesta, comunicacion, solucion_resolvio) values (%L, %L, 5, 4, 5, 5)',
    (select ticket_a from workflow_fixture), (select requester_id from workflow_fixture)
  ),
  '23505',
  null,
  'solo se puede enviar una encuesta por ticket'
);

update public.tickets t
set estado = 'devuelto'
from workflow_fixture f
where t.id = f.ticket_a;
reset role;

select is(
  (select estado::text from public.tickets t join workflow_fixture f on t.id = f.ticket_a),
  'devuelto',
  'dueño puede reabrir ticket cerrado'
);

select ok(
  (select t.fecha_resolucion is null
      and (to_jsonb(t) - array['estado', 'fecha_resolucion', 'actualizado_en'])
        = (to_jsonb(b) - array['estado', 'fecha_resolucion', 'actualizado_en'])
   from public.tickets t join ticket_before_reopen b on b.id = t.id),
  'la reapertura limpia fecha de resolución y conserva los demás campos'
);

select is(
  (select count(*) from public.ticket_estados h
   join workflow_fixture f on f.ticket_a = h.ticket_id
   where h.estado_anterior = 'cerrado' and h.estado_nuevo = 'devuelto'
     and h.usuario_id = f.requester_id),
  1::bigint,
  'solo el cambio autorizado crea un evento de reapertura con el solicitante como autor'
);

select ok(
  not has_table_privilege('authenticated', 'public.hibp_cache', 'select')
  and not has_table_privilege('authenticated', 'public.sla_config', 'select'),
  'tablas sensibles no son legibles directamente por authenticated'
);

select set_config('request.jwt.claim.sub', requester_id::text, true)
from workflow_fixture;
set local role authenticated;
update public.tickets t
set estado = 'cerrado'
from workflow_fixture f
where t.id = f.ticket_b and t.estado = 'abierto';
reset role;

select ok(
  (select estado = 'cerrado' and tecnico_asignado_id is not null and fecha_resolucion is null
   from public.tickets t join workflow_fixture f on t.id = f.ticket_b),
  'solicitante cancela ticket asignado sin resolverlo'
);

select ok(
  exists (
    select 1 from public.ticket_estados h
    join workflow_fixture f on f.ticket_b = h.ticket_id
    where h.estado_anterior = 'abierto' and h.estado_nuevo = 'cerrado'
      and h.usuario_id = f.requester_id
  ),
  'cancelación conserva el evento de historial y su autor'
);

select ok(
  not exists (
    select 1
    from unnest(array['anon', 'authenticated', 'service_role']) as roles(name)
    where has_any_column_privilege(name, 'public.ticket_estados', 'INSERT')
       or has_any_column_privilege(name, 'public.ticket_estados', 'UPDATE')
       or has_table_privilege(name, 'public.ticket_estados', 'DELETE')
       or has_table_privilege(name, 'public.ticket_estados', 'TRUNCATE')
       or has_function_privilege(name, 'public.ticket_cambio_trigger()', 'EXECUTE')
       or has_sequence_privilege(name, 'public.ticket_estados_id_seq', 'USAGE')
  ),
  'la API carece de escritura directa y de ejecución del disparador'
);

select set_config('request.jwt.claim.sub', requester_id::text, true)
from workflow_fixture;
set local role authenticated;
select is(
  (select count(*) from public.ticket_estados h
   join workflow_fixture f on f.ticket_a = h.ticket_id
   where h.estado_anterior = 'cerrado' and h.estado_nuevo = 'devuelto'
     and h.usuario_id = f.requester_id),
  1::bigint,
  'el solicitante puede leer el evento que produjo su reapertura'
);
reset role;

-- A second ordinary user has no such visibility. Restore their fixture role.
update public.profiles p set rol = 'usuario'
from workflow_fixture f where p.id = f.other_user_id;
select set_config('request.jwt.claim.sub', other_user_id::text, true)
from workflow_fixture;
set local role authenticated;
select is(
  (select count(*) from public.ticket_estados h
   join workflow_fixture f on f.ticket_a = h.ticket_id),
  0::bigint,
  'un solicitante ajeno no puede leer el historial del ticket'
);
reset role;

select set_config('request.jwt.claim.sub', t.tecnico_asignado_id::text, true)
from public.tickets t join workflow_fixture f on t.id = f.ticket_a;
set local role authenticated;
with updated as (
  update public.tickets t set estado = 'devuelto'
  from workflow_fixture f where t.id = f.ticket_a
  returning t.id
)
select is((select count(*) from updated), 1::bigint, 'el update sin cambio afecta el ticket asignado');
reset role;

select is(
  (select count(*) from public.ticket_estados h
   join workflow_fixture f on f.ticket_a = h.ticket_id and h.tipo_evento = 'estado'),
  2::bigint,
  'los intentos rechazados y la escritura sin cambio no crean eventos'
);

select ok(
  exists (
    select 1 from public.ticket_estados h
    join workflow_fixture f on f.ticket_a = h.ticket_id
    join public.tickets t on t.id = f.ticket_a
    where h.tipo_evento = 'asignacion' and h.tecnico_de is null
      and h.tecnico_para = t.tecnico_asignado_id and h.usuario_id = f.requester_id
  ),
  'la asignación automática conserva el técnico asignado y el autor de la solicitud'
);

-- Apply an authorized change of technician and mesa as an active administrator.
update public.profiles p set rol = 'administrador'
from workflow_fixture f where p.id = f.other_user_id;
select set_config('request.jwt.claim.sub', other_user_id::text, true),
       set_config('helpdesk.test.target_mesa', (
         select m.id::text from public.mesas m where m.id <> f.mesa_id order by m.id limit 1
       ), true),
       set_config('helpdesk.test.target_categoria', (
         select c.id::text from public.ticket_categories c where c.id <> f.categoria_id order by c.id limit 1
       ), true)
from workflow_fixture f;
set local role authenticated;
update public.tickets t
set tecnico_asignado_id = null,
    mesa_id = current_setting('helpdesk.test.target_mesa')::int,
    categoria_id = current_setting('helpdesk.test.target_categoria')::int
from workflow_fixture f where t.id = f.ticket_a;
reset role;

select is(
  (select count(*) from public.ticket_estados h
   join workflow_fixture f on f.ticket_a = h.ticket_id
   where h.tipo_evento = 'asignacion' and h.tecnico_de is not null
     and h.tecnico_para is null and h.usuario_id = f.other_user_id),
  1::bigint,
  'un cambio autorizado de técnico registra un solo evento con el actor real'
);

select is(
  (select count(*) from public.ticket_estados h
   join workflow_fixture f on f.ticket_a = h.ticket_id
   join public.tickets t on t.id = f.ticket_a
   where h.tipo_evento = 'asignacion' and h.mesa_de = f.mesa_id
     and h.mesa_para = t.mesa_id and h.usuario_id = f.other_user_id),
  1::bigint,
  'un cambio autorizado de mesa registra sus valores anterior y nuevo'
);

select is(
  (select count(*) from public.ticket_estados h
   join workflow_fixture f on f.ticket_a = h.ticket_id
   join public.tickets t on t.id = f.ticket_a
   where h.tipo_evento = 'asignacion' and h.categoria_de = f.categoria_id
     and h.categoria_para = t.categoria_id and h.usuario_id = f.other_user_id),
  1::bigint,
  'un cambio autorizado de categoría registra sus valores anterior y nuevo'
);

-- RF-14: ticket A is in the destination mesa and currently unassigned.
create temporary table reassignment_fixture as
select f.*, t.mesa_id as destination_mesa, (
  select count(*) from public.ticket_estados h where h.ticket_id = t.id
) as previous_events
from workflow_fixture f join public.tickets t on t.id = f.ticket_a;
grant select on reassignment_fixture to authenticated;

update public.profiles p set activo = false, mesa_id = f.destination_mesa
from reassignment_fixture f where p.id = f.technician_a;

select set_config('request.jwt.claim.sub', other_user_id::text, true)
from reassignment_fixture;
set local role authenticated;
select throws_ok(
  format('select public.reassign_ticket(%L, %L)', ticket_a, technician_a),
  '23514', 'El destino debe ser un técnico activo de la mesa destino',
  'rechaza un técnico inactivo de la mesa destino'
) from reassignment_fixture;
select throws_ok(
  format('select public.reassign_ticket(%L, %L)', ticket_a, technician_b),
  '23514', 'El destino debe ser un técnico activo de la mesa destino',
  'rechaza un técnico activo de otra mesa'
) from reassignment_fixture;
select throws_ok(
  format('select public.reassign_ticket(%L, %L)', ticket_a, requester_id),
  '23514', 'El destino debe ser un técnico activo de la mesa destino',
  'rechaza un perfil sin rol técnico'
) from reassignment_fixture;
select throws_ok(
  format('update public.tickets set tecnico_asignado_id = %L where id = %L', technician_b, ticket_a),
  '23514', 'El destino debe ser un técnico activo de la mesa destino',
  'un update directo también valida el destino'
) from reassignment_fixture;
reset role;

select ok(
  (select t.mesa_id = f.destination_mesa and t.tecnico_asignado_id is null
    and (select count(*) from public.ticket_estados h where h.ticket_id = t.id) = f.previous_events
   from public.tickets t join reassignment_fixture f on t.id = f.ticket_a),
  'las reasignaciones rechazadas conservan el ticket y el historial'
);

select set_config('request.jwt.claim.sub', requester_id::text, true)
from reassignment_fixture;
set local role authenticated;
select throws_ok(
  format('select public.reassign_ticket(%L)', ticket_a),
  '42501', 'No autorizado para reasignar este ticket',
  'el solicitante no puede reasignar'
) from reassignment_fixture;
reset role;

-- Move ticket and assignment together. Technician B belongs to the original mesa.
select set_config('request.jwt.claim.sub', other_user_id::text, true)
from reassignment_fixture;
set local role authenticated;
select lives_ok(
  format('select public.reassign_ticket(%L, %L, %s)', ticket_a, technician_b, mesa_id),
  'el administrador cambia de mesa y asigna al técnico de la mesa elegida'
) from reassignment_fixture;
reset role;

select ok(
  (select t.mesa_id = f.mesa_id and t.tecnico_asignado_id = f.technician_b
    from public.tickets t join reassignment_fixture f on t.id = f.ticket_a),
  'el cambio de mesa y técnico se guarda conjuntamente'
);

select set_config('request.jwt.claim.sub', technician_b::text, true)
from reassignment_fixture;
set local role authenticated;
select (public.reassign_ticket(f.ticket_a, p_mesa_id => f.destination_mesa)).id
from reassignment_fixture f;
reset role;

select ok(
  (select t.mesa_id = f.destination_mesa and t.tecnico_asignado_id is null
   from public.tickets t join reassignment_fixture f on t.id = f.ticket_a),
  'el técnico asignado puede trasladar el ticket a la cola sin técnico'
);

-- RF-06: repeated requests for the same owner and key return the first ticket.
create temporary table ticket_creation_fixture as
select f.requester_id, f.mesa_id, f.categoria_id, gen_random_uuid() as request_key
from workflow_fixture f;
grant select on ticket_creation_fixture to authenticated;

select set_config('request.jwt.claim.sub', requester_id::text, true)
from ticket_creation_fixture;
set local role authenticated;
select lives_ok(format('select * from public.create_ticket_once(%L, %s, %s, %L, %L, %L)',
  request_key, categoria_id, mesa_id, 'Solicitud repetida', 'Descripción de la solicitud repetida', 'media'
), 'crea el ticket solicitado una sola vez')
from ticket_creation_fixture;

select results_eq(
  format('select id, numero from public.create_ticket_once(%L, %s, %s, %L, %L, %L)',
    request_key, categoria_id, mesa_id, 'Solicitud repetida', 'Descripción de la solicitud repetida', 'alta'),
  'select id, numero from public.tickets where asunto = ''Solicitud repetida''',
  'reintento devuelve el número y el identificador iniciales aunque cambie la prioridad derivada'
) from ticket_creation_fixture;

select throws_ok(
  format('select * from public.create_ticket_once(%L, %s, %s, %L, %L, %L)',
    request_key, categoria_id, mesa_id, 'Contenido diferente', 'Descripción de la solicitud repetida', 'media'),
  'PT409', 'La clave de creación ya se usó con otros datos',
  'rechaza la reutilización de la clave con otro contenido'
) from ticket_creation_fixture;
reset role;

select is(
  (select count(*) from public.tickets t join ticket_creation_fixture f on t.usuario_id = f.requester_id
    where t.asunto in ('Solicitud repetida', 'Contenido diferente')), 1::bigint,
  'el reintento y el conflicto dejan un solo ticket'
);

select ok(
  not has_table_privilege('authenticated', 'private.ticket_creation_requests', 'SELECT')
  and not has_table_privilege('authenticated', 'private.ticket_creation_requests', 'INSERT')
  and not has_function_privilege('anon',
    'public.create_ticket_once(uuid,integer,integer,text,text,public.prioridad_ticket,integer,integer,numeric,text)', 'EXECUTE'),
  'la reserva queda privada y la RPC exige una sesión autenticada'
);

select set_config('request.jwt.claim.sub', other_user_id::text, true)
from workflow_fixture;
set local role authenticated;
select throws_ok(
  format(
    'insert into public.tickets (usuario_id, mesa_id, categoria_id, asunto, descripcion, prioridad) values (%L, %s, %s, %L, %L, %L)',
    other_user_id, mesa_id, categoria_id, 'Histórico importado',
    'Ticket histórico de prueba para RF-26', 'media'
  ),
  '42501', 'new row violates row-level security policy for table "tickets"',
  'el administrador también debe usar la RPC para importar'
) from workflow_fixture;
select throws_ok(
  format('select * from public.create_ticket_once(%L, %s, %s, %L, %L, %L)',
    gen_random_uuid(), categoria_id, mesa_id, 'Alta normal como administrador',
    'Ticket normal de prueba para RF-06', 'media'),
  '42501', 'No autorizado para crear tickets',
  'el administrador usa el flujo de importación y no el alta normal'
) from workflow_fixture;
reset role;

update public.profiles p set activo = false
from workflow_fixture f where p.id = f.other_user_id;
set local role authenticated;
select throws_ok(
  format(
    'insert into public.tickets (usuario_id, mesa_id, categoria_id, asunto, descripcion, prioridad) values (%L, %s, %s, %L, %L, %L)',
    other_user_id, mesa_id, categoria_id, 'Histórico rechazado',
    'Importación intentada por administrador inactivo', 'media'
  ),
  '42501', 'new row violates row-level security policy for table "tickets"',
  'el administrador inactivo no puede importar tickets históricos'
) from workflow_fixture;
reset role;

create temporary table ai_creation_fixture as
select f.*, gen_random_uuid() as ai_key, gen_random_uuid() as retry_key
from ticket_creation_fixture f;
grant select on ai_creation_fixture to authenticated;

select set_config('request.jwt.claim.sub', requester_id::text, true)
from ai_creation_fixture;
set local role authenticated;
select lives_ok(format('select * from public.create_ticket_once(%L, %s, %s, %L, %L, %L, %s, %s, 0.875, %L)',
  ai_key, categoria_id, mesa_id, 'Solicitud BETO', 'Descripción de la solicitud BETO',
  'media', categoria_id, mesa_id, 'beto'
), 'crea un ticket con sugerencia BETO')
from ai_creation_fixture;
reset role;

select ok(
  (select f.fuente = 'beto' and f.confianza = 0.875 and f.estado = 'pendiente'
    and f.sugerido_categoria_id = t.categoria_id and f.sugerido_mesa_id = t.mesa_id
   from public.ticket_ia_feedback f join public.tickets t on t.id = f.ticket_id
   where t.asunto = 'Solicitud BETO'),
  'persiste la fuente, categoría, mesa y confianza en la fila del ticket'
);

update public.ticket_ia_feedback f
set estado = 'confirmada', validado_por = t.tecnico_asignado_id, validado_en = now()
from public.tickets t
where t.id = f.ticket_id and t.asunto = 'Solicitud BETO';

set local role authenticated;
select lives_ok(format('select * from public.create_ticket_once(%L, %s, %s, %L, %L, %L, %s, %s, 0.55, %L)',
  ai_key, categoria_id, mesa_id, 'Solicitud BETO', 'Descripción de la solicitud BETO',
  'media', categoria_id, mesa_id, 'reglas'
), 'acepta el reintento con otra sugerencia calculada')
from ai_creation_fixture;

select throws_ok(format(
  'select * from public.create_ticket_once(%L, %s, %s, %L, %L, %L, 2147483647, %s, 0.7, %L)',
  retry_key, categoria_id, mesa_id, 'Rollback BETO', 'Descripción para probar reversión',
  'media', mesa_id, 'beto'
), '23503', null, 'un error al guardar el feedback revierte toda la creación')
from ai_creation_fixture;
reset role;

select ok(
  (select count(*) = 1 and bool_and(f.fuente = 'beto' and f.confianza = 0.875 and f.estado = 'confirmada')
   from public.ticket_ia_feedback f join public.tickets t on t.id = f.ticket_id
   where t.asunto = 'Solicitud BETO'),
  'conserva una sola fila y la validación ya registrada'
);

select ok(
  not exists (select 1 from public.tickets where asunto = 'Rollback BETO')
  and not exists (
    select 1 from private.ticket_creation_requests r
    join ai_creation_fixture f on r.clave = f.retry_key and r.usuario_id = f.requester_id
  ),
  'el intento fallido no deja ticket ni reserva'
);

set local role authenticated;
select lives_ok(format(
  'select * from public.create_ticket_once(%L, %s, %s, %L, %L, %L, %s, null, 0.7, %L)',
  retry_key, categoria_id, mesa_id, 'Rollback BETO', 'Descripción para probar reversión',
  'media', categoria_id, 'reglas'
), 'la misma clave permite reintentar con una sugerencia válida')
from ai_creation_fixture;
reset role;

select ok(
  (select f.fuente = 'reglas' and f.sugerido_mesa_id is null and f.confianza = 0.7
   from public.ticket_ia_feedback f join public.tickets t on t.id = f.ticket_id where t.asunto = 'Rollback BETO'),
  'conserva la procedencia de reglas locales y admite una mesa sugerida ausente'
);

select * from finish();
rollback;
