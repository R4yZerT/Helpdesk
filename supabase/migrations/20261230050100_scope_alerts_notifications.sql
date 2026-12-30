-- RF-21/23/24. Los clientes solo cambian estado y leida.
alter table public.alertas_ia enable row level security;
alter table public.notificaciones enable row level security;
revoke all on public.alertas_ia, public.notificaciones from public, anon, authenticated;
grant select on public.alertas_ia, public.notificaciones to authenticated;
grant update (estado) on public.alertas_ia to authenticated;
grant update (leida) on public.notificaciones to authenticated;

drop policy if exists alertas_ia_select_jefe_admin on public.alertas_ia;
drop policy if exists alertas_ia_update_jefe_admin on public.alertas_ia;
create policy alertas_personal_activo on public.alertas_ia for select to authenticated
using (exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.activo
    and p.rol in ('jefe','administrador')
    and (p.mesa_id is null or p.mesa_id = alertas_ia.mesa_id)
));
create policy alertas_marcar on public.alertas_ia for update to authenticated
using (exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.activo
    and p.rol in ('jefe','administrador')
    and (p.mesa_id is null or p.mesa_id = alertas_ia.mesa_id)
)) with check (estado in ('vista','resuelta'));

-- La procedencia permite revocar visibilidad tras cambios de mesa o rol.
-- Conservar sin exponer avisos históricos de procedencia no verificable.
alter table public.notificaciones
  add column alerta_id bigint references public.alertas_ia(id) on delete cascade,
  add column comentario_id bigint references public.ticket_comentarios(id) on delete cascade;
create index notificaciones_alerta_idx on public.notificaciones(alerta_id) where alerta_id is not null;
create index notificaciones_comentario_idx on public.notificaciones(comentario_id) where comentario_id is not null;
drop policy if exists notificaciones_select_own on public.notificaciones;
drop policy if exists notificaciones_update_own on public.notificaciones;
create policy notificaciones_destinatario on public.notificaciones for select to authenticated
using (
  usuario_id = (select auth.uid())
  and exists (select from public.profiles p where p.id = (select auth.uid()) and p.activo)
  and (ticket_id is null or exists (select from public.tickets t where t.id = notificaciones.ticket_id))
  and (tipo <> 'alerta_pico' or exists (select from public.alertas_ia a where a.id = notificaciones.alerta_id))
  and (tipo <> 'comentario' or exists (select from public.ticket_comentarios c where c.id = notificaciones.comentario_id))
);
-- UPDATE requiere también la política SELECT. La única columna modificable es leida.
create policy notificaciones_marcar on public.notificaciones for update to authenticated
using (usuario_id = (select auth.uid()) and exists (
  select from public.profiles p where p.id = (select auth.uid()) and p.activo
)) with check (usuario_id = (select auth.uid()) and leida);

create or replace function public.trg_notificar_alerta_ia()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.tipo in ('pico_inusual','pico_esperado','ticket_estancado')
     and new.severidad in ('alta','critica') then
    insert into public.notificaciones (usuario_id, tipo, titulo, cuerpo, alerta_id)
    select p.id, 'alerta_pico',
      case new.tipo when 'pico_esperado' then 'Pico de tickets esperado'
                    when 'ticket_estancado' then 'Ticket estancado'
                    else 'Pico inusual de tickets' end,
      new.mensaje, new.id
    from public.profiles p where p.activo and p.rol in ('jefe','administrador')
      and (p.mesa_id is null or p.mesa_id = new.mesa_id);
  end if;
  return new;
end $$;

create or replace function public.trg_notificar_comentario()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notificaciones(usuario_id,tipo,titulo,cuerpo,ticket_id,comentario_id)
  select p.id, 'comentario', format('Nuevo comentario en Ticket #%s',t.numero),
         left(new.comentario,120), t.id, new.id
  from public.tickets t join public.profiles p on (
    (p.id = t.usuario_id and not new.interno)
    or (p.id = t.tecnico_asignado_id and p.rol = 'tecnico' and p.mesa_id = t.mesa_id)
  ) where t.id = new.ticket_id and p.activo and p.id <> new.usuario_id;
  return new;
end $$;
revoke execute on function public.trg_notificar_comentario(), public.trg_notificar_alerta_ia() from public,anon,authenticated;

create or replace function public.generar_alertas_ia()
returns table (insertados bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  scope_mesa integer;
  v_estancados bigint := 0;
  v_picos bigint := 0;
  v_sla bigint := 0;
begin
  -- Cron y service_role mantienen el recorrido completo de mantenimiento.
  if current_setting('role') not in ('service_role','postgres','supabase_admin')
     and not (current_setting('role') = 'none' and session_user in ('postgres','supabase_admin')) then
    select p.mesa_id into scope_mesa from public.profiles p
    where p.id = auth.uid() and p.activo and p.rol in ('jefe','administrador');
    if not found then
      raise exception 'No autorizado para generar alertas' using errcode = '42501';
    end if;
  end if;
  -- A) Tickets estancados > 2 días sin movimiento (abierto/en_proceso/devuelto)
  with candidatos as (
    select t.id, t.numero, t.mesa_id, t.prioridad, t.estado, t.categoria_id, t.actualizado_en, t.creado_en,
           m.nombre as mesa_nombre, c.subcategoria
    from public.tickets t
    left join public.mesas m on m.id = t.mesa_id
    left join public.ticket_categories c on c.id = t.categoria_id
    where (scope_mesa is null or t.mesa_id = scope_mesa)
      and t.estado in ('abierto','en_proceso','devuelto')
      and t.actualizado_en < now() - interval '2 days'
      and not exists (
        select 1 from public.alertas_ia a
        where a.tipo = 'ticket_estancado'::public.tipo_alerta_ia
          and a.ticket_id = t.id
          and a.estado = 'nueva'
          and a.creado_en > now() - interval '2 days'
      )
  )
  insert into public.alertas_ia (tipo, ticket_id, mesa_id, mensaje, severidad, estado)
  select
    'ticket_estancado'::public.tipo_alerta_ia,
    cand.id,
    cand.mesa_id,
    format('Ticket #%s estancado %s días en %s — %s · %s',
      cand.numero,
      extract(day from now() - cand.actualizado_en)::int,
      cand.estado,
      cand.subcategoria,
      coalesce(cand.mesa_nombre,'Sin mesa')
    ),
    case cand.prioridad
      when 'critica' then 'critica'
      when 'alta' then 'alta'
      when 'media' then 'media'
      else 'baja'
    end,
    'nueva'
  from candidatos cand;
  GET DIAGNOSTICS v_estancados = ROW_COUNT;

  -- B) Picos inusuales por mesa: volumen 24h > 1.5× promedio diario 7d y >=5
  with stats_24h as (
    select t.mesa_id, count(*)::numeric as cnt_24h
    from public.tickets t
    where (scope_mesa is null or t.mesa_id = scope_mesa)
      and t.creado_en > now() - interval '24 hours'
    group by t.mesa_id
  ),
  stats_7d as (
    select t.mesa_id, count(*)::numeric / 7.0 as avg_dia
    from public.tickets t
    where (scope_mesa is null or t.mesa_id = scope_mesa)
      and t.creado_en >= now() - interval '7 days'
      and t.creado_en < now() - interval '1 hour'
    group by t.mesa_id
  ),
  picos as (
    select
      s24.mesa_id,
      s24.cnt_24h,
      coalesce(s7.avg_dia, 0) as avg_dia,
      case when coalesce(s7.avg_dia,0) > 0 then s24.cnt_24h / s7.avg_dia else 999 end as ratio,
      m.nombre as mesa_nombre
    from stats_24h s24
    left join stats_7d s7 on s7.mesa_id is not distinct from s24.mesa_id
    left join public.mesas m on m.id = s24.mesa_id
    where s24.cnt_24h >= 5
      and (
        (coalesce(s7.avg_dia,0) = 0 and s24.cnt_24h >= 8)
        or s24.cnt_24h > coalesce(s7.avg_dia,0) * 1.5
      )
      and not exists (
        select 1 from public.alertas_ia a
        where a.tipo = 'pico_inusual'::public.tipo_alerta_ia
          and coalesce(a.mesa_id, -1) = coalesce(s24.mesa_id, -1)
          and a.estado = 'nueva'
          and a.creado_en > now() - interval '24 hours'
      )
  )
  insert into public.alertas_ia (tipo, mesa_id, mensaje, severidad, estado)
  select
    'pico_inusual'::public.tipo_alerta_ia,
    p.mesa_id,
    format('Pico inusual en %s: %s tickets en 24h (promedio 7d: %s, +%s%%)',
      coalesce(p.mesa_nombre,'General'),
      p.cnt_24h::int,
      round(p.avg_dia,1),
      round((p.ratio - 1)*100)
    ),
    case when p.ratio >= 2.5 then 'critica' when p.ratio >= 2.0 then 'alta' when p.ratio >= 1.5 then 'media' else 'baja' end,
    'nueva'
  from picos p;
  GET DIAGNOSTICS v_picos = ROW_COUNT;

  -- C) SLA vencidos (sincronizado con 20260911000000)
  with vencidos as (
    select t.id, t.numero, t.mesa_id, t.prioridad, m.nombre as mesa_nombre, c.subcategoria, t.sla_vence_en
    from public.tickets t
    left join public.mesas m on m.id=t.mesa_id
    left join public.ticket_categories c on c.id=t.categoria_id
    where (scope_mesa is null or t.mesa_id = scope_mesa)
      and t.estado not in ('cerrado','solucionado')
      and now() > coalesce(t.sla_vence_en, t.creado_en + public.sla_interval(t.prioridad))
      and not exists (select 1 from public.alertas_ia a where a.tipo='ticket_estancado'::public.tipo_alerta_ia and a.ticket_id=t.id and a.mensaje like '%SLA vencido%' and a.creado_en > now()-interval '12 hours')
  )
  insert into public.alertas_ia (tipo, ticket_id, mesa_id, mensaje, severidad, estado)
  select 'ticket_estancado'::public.tipo_alerta_ia, v.id, v.mesa_id, format('SLA vencido — Ticket #%s (%s) en %s · vence %s', v.numero, v.subcategoria, coalesce(v.mesa_nombre,'Sin mesa'), to_char(v.sla_vence_en,'YYYY-MM-DD HH24:MI')), case v.prioridad when 'critica' then 'critica' when 'alta' then 'alta' else 'media' end, 'nueva' from vencidos v;
  GET DIAGNOSTICS v_sla = ROW_COUNT;

  return query select (v_estancados + v_picos + v_sla)::bigint;
end;
$$;

revoke execute on function public.generar_alertas_ia() from public, anon;
grant execute on function public.generar_alertas_ia() to authenticated, service_role;
