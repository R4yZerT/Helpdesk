begin;

select plan(1);

select lives_ok($regression$
do $test$
declare
  requester uuid := gen_random_uuid();
  other_user uuid := gen_random_uuid();
  tech uuid := gen_random_uuid();
  chief uuid := gen_random_uuid();
  admin_id uuid := gen_random_uuid();
  inactive_chief uuid := gen_random_uuid();
  mesa_a integer;
  mesa_b integer;
  cat_a integer;
  cat_b integer;
  first_id uuid;
  second_id uuid;
  created_at timestamptz := date_trunc('week', now()) - interval '6 days 12 hours';
  mesas integer[];
  actor_id uuid;
  test_label text;
  expected integer;
  counts integer[];
  strict_mode boolean := true;
  scoped_ttr numeric;
  names text[]:=array['dashboard_kpis','dashboard_kpis_compat','dashboard_por_estado',
    'dashboard_por_prioridad','dashboard_evolucion','dashboard_carga_horaria','dashboard_picos_prediccion',
    'dashboard_picos_resumen','dashboard_patrones_categoria'];
  allowed integer;
begin
  insert into public.mesas(nombre) values ('QA dashboard legado A '||requester) returning id into mesa_a;
  insert into public.mesas(nombre) values ('QA dashboard legado B '||requester) returning id into mesa_b;
  mesas:=array[mesa_a,mesa_b];
  select min(id),max(id) into cat_a,cat_b from public.ticket_categories where activa;
  if cat_a is null or cat_a=cat_b then raise exception 'Se requieren dos categorías activas'; end if;
  insert into auth.users(id,aud,role,email,raw_user_meta_data,created_at,updated_at)
    select id,'authenticated','authenticated',id||'@example.invalid','{"full_name":"Dashboard QA"}',now(),now()
    from unnest(array[requester,other_user,tech,chief,admin_id,inactive_chief]) as id;
  update public.profiles set rol='tecnico',mesa_id=mesa_a where id=tech;
  update public.profiles set rol='jefe',activo=(id=chief) where id in (chief,inactive_chief);
  update public.profiles set rol='administrador' where id=admin_id;
  perform set_config('request.jwt.claim.sub',requester::text,true);
  set local role authenticated;
  select id into strict first_id from public.create_ticket_once(gen_random_uuid(),cat_a,mesa_a,
    'QA legado primero','Descripción sintética para dashboard legado','media');
  perform set_config('request.jwt.claim.sub',other_user::text,true);
  select id into strict second_id from public.create_ticket_once(gen_random_uuid(),cat_b,mesa_b,
    'QA legado segundo','Descripción sintética para dashboard legado','alta');
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  update public.tickets set estado='cerrado',solucion_aplicada='Cierre de comprobación'
    where id in (first_id,second_id);
  reset role;
  update public.tickets
  set creado_en=created_at,fecha_resolucion=created_at+case when id=first_id then interval '2 hours' else interval '10 hours' end
  where id in (first_id,second_id);

  select count(*) into allowed from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname=any(names) and has_function_privilege('anon',p.oid,'EXECUTE');
  raise notice 'Permiso EXECUTE para anon: % de 9 RPC',allowed;
  if strict_mode and allowed<>0 then raise exception 'Existen RPC legadas accesibles para anon'; end if;
  if strict_mode then
    set local role anon;
    begin
      perform public.dashboard_por_estado(p_mesa_ids=>mesas);
      raise exception 'El rol anon ejecutó un RPC legado';
    exception when insufficient_privilege then null;
    end;
    reset role;
  end if;

  for test_label,actor_id,expected in
    select * from (values ('jefe activo',chief,2),('administrador activo',admin_id,2),
      ('solicitante activo',requester,1),('técnico activo',tech,1),
      ('jefe inactivo',inactive_chief,0),('solicitante desactivado',other_user,0),('técnico desactivado',tech,0)) as x(label,id,val)
  loop
    if test_label='solicitante desactivado' or test_label='técnico desactivado' then
      update public.profiles set activo=false where id=actor_id;
    end if;
    perform set_config('request.jwt.claim.sub',actor_id::text,true);
    set local role authenticated;
    counts:=array[
      (select total from public.dashboard_kpis(p_mesa_ids=>mesas)),
      (select total from public.dashboard_kpis_compat(p_mesa_ids=>mesas)),
      (select coalesce(sum(cnt),0)::integer from public.dashboard_por_estado(p_mesa_ids=>mesas)),
      (select coalesce(sum(cnt),0)::integer from public.dashboard_por_prioridad(p_mesa_ids=>mesas)),
      (select coalesce(sum(cnt),0)::integer from public.dashboard_evolucion(p_mesa_ids=>mesas)),
      (select coalesce(sum(cnt),0)::integer from public.dashboard_carga_horaria(p_mesa_ids=>mesas)),
      (select count(*) from public.dashboard_picos_prediccion(p_mesa_ids=>mesas)),
      (select count(*) from public.dashboard_picos_resumen(p_mesa_ids=>mesas)),
      (select count(*) from public.dashboard_patrones_categoria(p_mesa_ids=>mesas))
    ];
    raise notice 'Visibilidad %: %',test_label,counts;
    if (strict_mode or expected<>0) and counts is distinct from array_fill(expected,array[9]) then
      raise exception 'Visibilidad inesperada para %',test_label;
    end if;
    if strict_mode then
      select ttr_horas into scoped_ttr from public.dashboard_kpis(p_mesa_ids=>mesas,p_categoria_id=>cat_a);
      if (expected=0 and scoped_ttr is not null) or (expected<>0 and scoped_ttr is distinct from 2) then
        raise exception 'TTR filtrado incorrecto para %: %',test_label,scoped_ttr;
      end if;
    end if;
    reset role;
  end loop;

  if strict_mode then
    perform set_config('request.jwt.claim.sub',chief::text,true);
    set local role authenticated;
    if (select sum(cnt) from public.dashboard_por_estado(p_mesa_ids=>array[mesa_a],p_categoria_id=>cat_a)) is distinct from 1
      or exists(select 1 from public.dashboard_por_prioridad(p_mesa_ids=>array[mesa_a],p_categoria_id=>cat_b)) then
      raise exception 'Cambió el contrato de filtros de los RPC de respaldo';
    end if;
    reset role;
    raise notice 'Con candidato: permisos, alcance por rol, filtros y TTR verificados.';
  end if;
end;
$test$;
$regression$, 'Dashboard legacy RPCs enforce active profiles, role scope, filters and TTR');

select * from finish();
rollback;
