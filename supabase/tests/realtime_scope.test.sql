begin;
select plan(8);
select is((select count(*) from pg_publication_tables where pubname='supabase_realtime'
  and schemaname='public' and tablename in ('tickets','notificaciones')),2::bigint,'Ambas tablas publicadas');
select ok(not has_table_privilege('anon','public.notificaciones','select')
  and not has_table_privilege('anon','public.alertas_ia','select'),'Sin lectura anónima');
select ok(not has_function_privilege('anon','public.generar_alertas_ia()','execute'),'Sin generación anónima');
select ok(has_column_privilege('authenticated','public.notificaciones','leida','update')
  and not has_column_privilege('authenticated','public.notificaciones','usuario_id','update')
  and not has_column_privilege('authenticated','public.notificaciones','cuerpo','update'),'Solo lectura del aviso modificable');
select ok(has_column_privilege('authenticated','public.alertas_ia','estado','update')
  and not has_column_privilege('authenticated','public.alertas_ia','mensaje','update')
  and not has_column_privilege('authenticated','public.alertas_ia','mesa_id','update'),'Solo estado de alerta modificable');
select ok(not has_table_privilege('authenticated','public.notificaciones','insert,delete'),'Avisos administrados por servidor');
select ok(not has_table_privilege('authenticated','public.alertas_ia','insert,delete'),'Alertas administradas por servidor');

select lives_ok($scope$
do $test$
declare
  owner_a uuid := gen_random_uuid(); owner_b uuid := gen_random_uuid();
  chief uuid := gen_random_uuid(); delegate uuid := gen_random_uuid();
  tech uuid := gen_random_uuid(); general uuid := gen_random_uuid();
  a int; b int; cat int; ta uuid; tb uuid; alert_a bigint; alert_b bigint; actor uuid;
begin
  insert into public.mesas(nombre) values ('scope A '||chief) returning id into a;
  insert into public.mesas(nombre) values ('scope B '||chief) returning id into b;
  select min(id) into cat from public.ticket_categories where activa;
  insert into auth.users(id,aud,role,email,raw_user_meta_data,created_at,updated_at)
    select id,'authenticated','authenticated',id||'@example.invalid','{"full_name":"QA scope"}',now(),now()
    from unnest(array[owner_a,owner_b,chief,delegate,tech,general]) id;
  update public.profiles set rol='jefe',mesa_id=a where id=chief;
  update public.profiles set rol='administrador',mesa_id=b where id=delegate;
  update public.profiles set rol='administrador',mesa_id=null where id=general;
  update public.profiles set rol='tecnico',mesa_id=a where id=tech;
  perform set_config('request.jwt.claim.sub',owner_a::text,true);
  set local role authenticated;
  select id into strict ta from public.create_ticket_once(gen_random_uuid(),cat,a,'Prueba A','Descripción de prueba A','alta');
  perform set_config('request.jwt.claim.sub',owner_b::text,true);
  select id into strict tb from public.create_ticket_once(gen_random_uuid(),cat,b,'Prueba B','Descripción de prueba B','alta');
  reset role;
  update public.tickets set sla_vence_en=now()-interval '1 hour' where id in (ta,tb);
  insert into public.ticket_comentarios(ticket_id,usuario_id,comentario,interno)
    values (ta,tech,'Solo equipo',true),(ta,tech,'Respuesta visible',false);
  if exists(select from public.notificaciones where usuario_id=owner_a and cuerpo='Solo equipo')
    or not exists(select from public.notificaciones where usuario_id=owner_a and cuerpo='Respuesta visible')
    then raise exception 'Filtrado de comentarios'; end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',chief::text,true);
  perform public.generar_alertas_ia();
  select id into strict alert_a from public.alertas_ia where ticket_id=ta;
  reset role;
  if exists(select from public.alertas_ia where ticket_id=tb)
    or exists(select from public.notificaciones where alerta_id=alert_a and usuario_id=delegate)
    then raise exception 'Generación o distribución fuera de ámbito'; end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',delegate::text,true);
  perform public.generar_alertas_ia();
  select id into strict alert_b from public.alertas_ia where ticket_id=tb;
  if exists(select from public.tickets where id=ta)
    or (select total from public.dashboard_kpis(p_mesa_ids=>array[a,b])) <> 1
    then raise exception 'Administrador delegado fuera de ámbito'; end if;
  begin
    perform public.reassign_ticket(ta);
    raise exception 'Reasignación fuera de ámbito';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',chief::text,true);
  update public.alertas_ia set estado='resuelta' where id=alert_b;
  if found then raise exception 'Cambio de alerta ajena'; end if;
  update public.alertas_ia set estado='vista' where id=alert_a;
  if not found then raise exception 'No pudo marcar alerta propia'; end if;
  update public.notificaciones set leida=true where usuario_id=general;
  if found then raise exception 'Cambio de aviso ajeno'; end if;
  update public.notificaciones set leida=true where alerta_id=alert_a;
  if not found then raise exception 'No pudo marcar aviso propio'; end if;
  foreach actor in array array[tech,owner_a] loop
    perform set_config('request.jwt.claim.sub',actor::text,true);
    if exists(select from public.alertas_ia) or (select count(*) from public.tickets where id in (ta,tb)) <> 1
      then raise exception 'Alcance operativo incorrecto'; end if;
    begin
      perform public.generar_alertas_ia();
      raise exception 'Generación no autorizada';
    exception when insufficient_privilege then null; end;
  end loop;
  perform set_config('request.jwt.claim.sub',general::text,true);
  if (select count(*) from public.alertas_ia where id in (alert_a,alert_b))<>2
    then raise exception 'Acceso general incompleto'; end if;
  reset role;
  update public.profiles set mesa_id=b where id=chief;
  update public.profiles set activo=false where id=owner_a;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',chief::text,true);
  if exists(select from public.notificaciones where alerta_id=alert_a) then raise exception 'Aviso previo visible tras traslado'; end if;
  perform set_config('request.jwt.claim.sub',owner_a::text,true);
  if exists(select from public.notificaciones) or exists(select from public.tickets)
    then raise exception 'Perfil inactivo con acceso'; end if;
  reset role;
end
$test$;
$scope$,'Aislamiento de dos mesas, transferencia, generación, comentarios, lectura y marcado');
rollback;
