begin;
select plan(16);

create temporary table ai_fixture as
select gen_random_uuid() as requester, gen_random_uuid() as technician,
       gen_random_uuid() as outsider, gen_random_uuid() as admin_id,
       (select min(id) from public.mesas where activa) as mesa_a,
       (select max(id) from public.mesas where activa) as mesa_b,
       (select min(id) from public.ticket_categories where activa) as cat_a,
       (select max(id) from public.ticket_categories where activa) as cat_b,
       null::uuid as confirmed_ticket, null::uuid as moved_ticket, null::uuid as corrected_ticket;
grant select on ai_fixture to authenticated, service_role;

insert into auth.users (id, email, raw_user_meta_data)
select id, id || '@ai-test.local', '{"full_name":"Prueba IA"}'
from ai_fixture f
cross join lateral unnest(array[f.requester, f.technician, f.outsider, f.admin_id]) as id;
update public.profiles p
set rol = 'tecnico', mesa_id = f.mesa_a from ai_fixture f where p.id = f.technician;
update public.profiles p
set rol = 'administrador' from ai_fixture f where p.id = f.admin_id;

select set_config('request.jwt.claim.sub', requester::text, true) from ai_fixture;
update ai_fixture f set
  confirmed_ticket = (select id from public.create_ticket_once(
    gen_random_uuid(), f.cat_a, f.mesa_a, 'Confirmar BETO', 'Ticket de prueba para confirmar', 'media',
    f.cat_a, f.mesa_a, 0.9, 'beto')),
  moved_ticket = (select id from public.create_ticket_once(
    gen_random_uuid(), f.cat_a, f.mesa_a, 'Trasladar BETO', 'Ticket de prueba para trasladar', 'media',
    f.cat_a, f.mesa_a, 0.8, 'beto')),
  corrected_ticket = (select id from public.create_ticket_once(
    gen_random_uuid(), f.cat_a, f.mesa_a, 'Corregir BETO', 'Ticket de prueba para corregir', 'media',
    f.cat_b, null, 0.7, 'beto'));

select ok(
  not has_any_column_privilege('authenticated', 'public.ticket_ia_feedback', 'UPDATE')
  and not has_function_privilege('anon',
    'public.validate_ticket_ai_feedback(uuid,text,integer,integer)', 'EXECUTE'),
  'la escritura directa queda cerrada y la RPC requiere autenticación'
);

select set_config('request.jwt.claim.sub', outsider::text, true) from ai_fixture;
set local role authenticated;
select throws_ok(
  format('select public.validate_ticket_ai_feedback(%L, %L)', confirmed_ticket, 'confirmada'),
  '42501', 'Solo el técnico asignado y activo puede validar la sugerencia',
  'un usuario ajeno no puede validar'
) from ai_fixture;
reset role;

select set_config('request.jwt.claim.sub', admin_id::text, true) from ai_fixture;
set local role authenticated;
select throws_ok(
  format('select public.validate_ticket_ai_feedback(%L, %L)', confirmed_ticket, 'confirmada'),
  '42501', 'Solo el técnico asignado y activo puede validar la sugerencia',
  'un administrador ajeno no puede validar'
) from ai_fixture;
reset role;

select set_config('request.jwt.claim.sub', technician::text, true) from ai_fixture;
set local role authenticated;
select throws_ok(
  format('select public.validate_ticket_ai_feedback(%L, %L)', corrected_ticket, 'confirmada'),
  '22023', 'La clasificación actual difiere de la sugerencia. Registra una corrección.',
  'una sugerencia distinta de la clasificación actual requiere corrección explícita'
) from ai_fixture;

select is(
  (public.validate_ticket_ai_feedback(confirmed_ticket, 'confirmada')).estado,
  'confirmada', 'el técnico asignado puede confirmar una sugerencia coincidente'
) from ai_fixture;

select throws_ok(
  format('select public.validate_ticket_ai_feedback(%L, %L)', confirmed_ticket, 'confirmada'),
  'PT409', 'La sugerencia ya fue validada',
  'una sugerencia validada no se sobrescribe'
) from ai_fixture;
reset role;

select ok(
  (select e.validado_por = f.technician and e.validado_en is not null
      and e.final_mesa_id = f.mesa_a and e.final_categoria_id = f.cat_a
   from ai_fixture f join public.ticket_ia_feedback e on e.ticket_id = f.confirmed_ticket),
  'PostgreSQL atribuye la confirmación a la sesión y conserva la clasificación'
);

-- Force a failure after the ticket is updated but before feedback can commit.
create function pg_temp.reject_feedback_for_test() returns trigger language plpgsql as $$
begin
  if new.ticket_id = current_setting('helpdesk.test.feedback_failure', true)::uuid then
    raise exception 'Fallo de feedback simulado' using errcode = '23514';
  end if;
  return new;
end;
$$;

select set_config('helpdesk.test.feedback_failure', moved_ticket::text, true) from ai_fixture;
create trigger zz_reject_feedback_for_test before update on public.ticket_ia_feedback
  for each row execute function pg_temp.reject_feedback_for_test();

set local role authenticated;
select throws_ok(
  format('select public.validate_ticket_ai_feedback(%L, %L, %s, %s)',
    moved_ticket, 'corregida', mesa_b, cat_b),
  '23514', 'Fallo de feedback simulado',
  'si falla el feedback, falla toda la reclasificación'
) from ai_fixture;
reset role;
drop trigger zz_reject_feedback_for_test on public.ticket_ia_feedback;

select ok(
  (select t.mesa_id = f.mesa_a and t.categoria_id = f.cat_a
      and t.tecnico_asignado_id = f.technician and e.estado = 'pendiente'
      and not exists (select 1 from public.ticket_estados h where h.ticket_id = t.id and h.mesa_para = f.mesa_b)
   from ai_fixture f join public.tickets t on t.id = f.moved_ticket
   join public.ticket_ia_feedback e on e.ticket_id = t.id),
  'el fallo conserva el ticket, el feedback y el historial originales'
);

set local role service_role;
select results_eq(
  $$ select d.estado from public.dataset_entrenamiento_ia d join ai_fixture f
     on d.ticket_id in (f.confirmed_ticket, f.moved_ticket, f.corrected_ticket) $$,
  $$ values ('confirmada'::text) $$,
  'el exportador ve la confirmación y excluye los dos tickets pendientes'
);
reset role;

set local role authenticated;
select is(
  (public.validate_ticket_ai_feedback(moved_ticket, 'corregida', mesa_b, cat_b)).estado,
  'corregida', 'el técnico puede corregir la mesa y la categoría'
) from ai_fixture;
select is(
  (public.validate_ticket_ai_feedback(corrected_ticket, 'corregida', mesa_a, cat_b)).estado,
  'corregida', 'la corrección sin mover de mesa también funciona'
) from ai_fixture;
reset role;

select ok(
  (select t.mesa_id = f.mesa_b and t.categoria_id = f.cat_b and t.tecnico_asignado_id is null
     and e.final_mesa_id = t.mesa_id and e.final_categoria_id = t.categoria_id
     and e.validado_por = f.technician and e.sugerido_categoria_id = f.cat_a
     and exists (select 1 from public.ticket_estados h where h.ticket_id = t.id
       and h.usuario_id = f.technician and h.mesa_para = f.mesa_b)
   from ai_fixture f join public.tickets t on t.id = f.moved_ticket
   join public.ticket_ia_feedback e on e.ticket_id = t.id),
  'el traslado conserva la sugerencia original, registra al actor y deja el ticket en cola'
);

select ok(
  (select t.tecnico_asignado_id = f.technician and t.categoria_id = f.cat_b
   from ai_fixture f join public.tickets t on t.id = f.corrected_ticket),
  'la corrección dentro de la misma mesa conserva al técnico'
);

set local role service_role;
select results_eq(
  $$ select d.estado, d.mesa_id, d.categoria_id, d.fue_corregida
     from ai_fixture f cross join lateral (
       values (1, f.confirmed_ticket), (2, f.moved_ticket), (3, f.corrected_ticket)
     ) as expected(position, id)
     join public.dataset_entrenamiento_ia d on d.ticket_id = expected.id
     order by expected.position $$,
  $$ select 'confirmada'::text, mesa_a, cat_a, false from ai_fixture
     union all select 'corregida', mesa_b, cat_b, true from ai_fixture
     union all select 'corregida', mesa_a, cat_b, true from ai_fixture $$,
  'una fila por ticket con su mesa y categoría validadas'
);
reset role;

select ok(
  not has_any_column_privilege('anon', 'public.dataset_entrenamiento_ia', 'SELECT')
  and not has_any_column_privilege('authenticated', 'public.dataset_entrenamiento_ia', 'SELECT'),
  'el dataset de entrenamiento queda reservado al rol interno'
);

select * from finish();
rollback;
