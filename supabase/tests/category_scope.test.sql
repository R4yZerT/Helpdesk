begin;
select plan(6);
select ok(not has_table_privilege('anon','public.ticket_categories','insert,update,delete,truncate'), 'Sin cambios anónimos');
select ok(not has_table_privilege('authenticated','public.ticket_categories','delete,truncate'), 'Baja lógica del catálogo');
select ok(not has_column_privilege('authenticated','public.mesas','dominio_categoria','update')
  and not has_column_privilege('authenticated','public.mesas','dominio_categoria','insert'),'Solo servidor vincula el dominio');
select is((select dominio_categoria from public.mesas where nombre='EAPSA'),'general','EAPSA usa general');
select is((select count(distinct dominio_categoria) from public.mesas),4::bigint,'Cuatro dominios enlazados');

select lives_ok($scope$
do $test$
declare
  admin_id uuid := gen_random_uuid(); general_id uuid := gen_random_uuid(); other_id uuid := gen_random_uuid();
  mapped int; unmapped int; own_cat int; other_cat int; actor_role text;
begin
  insert into auth.users(id,aud,role,email,raw_user_meta_data,created_at,updated_at)
    select id,'authenticated','authenticated',id||'@example.invalid','{"full_name":"QA catálogo"}',now(),now()
    from unnest(array[admin_id,general_id,other_id]) id;
  -- Simular un catálogo reinstalado con otros IDs y nombres.
  update public.mesas set dominio_categoria=null where dominio_categoria='tic';
  insert into public.mesas(nombre,dominio_categoria) values ('QA soporte '||admin_id,'tic') returning id into mapped;
  insert into public.mesas(nombre) values ('QA libre '||admin_id) returning id into unmapped;
  update public.profiles set rol='administrador',mesa_id=mapped where id=admin_id;
  update public.profiles set rol='administrador',mesa_id=null where id=general_id;

  perform set_config('request.jwt.claim.sub',general_id::text,true);
  set local role authenticated;
  update public.mesas set nombre='QA renombrada '||admin_id where id=mapped;
  if not found then raise exception 'General no pudo renombrar'; end if;
  insert into public.ticket_categories(dominio,subcategoria) values ('general','QA '||admin_id) returning id into other_cat;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  if not exists(select from public.mesas where id=unmapped) then raise exception 'Falta lectura RF-30'; end if;
  update public.mesas set activa=false where id=unmapped;
  if found then raise exception 'Cambio de dependencia no autorizado'; end if;
  insert into public.ticket_categories(dominio,subcategoria) values ('tic','QA '||admin_id) returning id into own_cat;
  update public.ticket_categories set activa=false where id=own_cat;
  if not found then raise exception 'No se pudo desactivar categoría propia'; end if;
  update public.ticket_categories set activa=false where id=other_cat;
  if found then raise exception 'Categoría ajena modificada'; end if;
  begin
    update public.ticket_categories set dominio='comunicaciones' where id=own_cat;
    raise exception 'Cambio de dominio permitido';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.ticket_categories(dominio,subcategoria) values ('general','QA fuera '||admin_id);
    raise exception 'Alta fuera del ámbito';
  exception when insufficient_privilege then null; end;
  reset role;
  update public.mesas set activa=false where id=mapped;
  set local role authenticated;
  update public.ticket_categories set activa=true where id=own_cat;
  if found then raise exception 'Mesa inactiva pudo editar'; end if;
  reset role;
  update public.profiles set mesa_id=unmapped where id=admin_id;
  set local role authenticated;
  update public.ticket_categories set activa=true where id=own_cat;
  if found then raise exception 'Mesa sin vínculo pudo editar'; end if;
  reset role;
  update public.profiles set activo=false where id=general_id;
  perform set_config('request.jwt.claim.sub',general_id::text,true);
  set local role authenticated;
  update public.ticket_categories set activa=true where id=own_cat;
  if found then raise exception 'Administrador inactivo pudo editar'; end if;
  reset role;
  foreach actor_role in array array['usuario','tecnico','jefe'] loop
    update public.profiles set rol=actor_role::public.rol_usuario,mesa_id=unmapped where id=other_id;
    perform set_config('request.jwt.claim.sub',other_id::text,true);
    set local role authenticated;
    if not exists(select from public.ticket_categories where id=other_cat) then raise exception 'Falta catálogo para %',actor_role; end if;
    update public.ticket_categories set activa=false where id=other_cat;
    if found then raise exception 'Edición por %',actor_role; end if;
    reset role;
  end loop;
end $test$;
$scope$, 'Separación de configuración y categorías por rol, estado y dependencia');
select * from finish();
rollback;
