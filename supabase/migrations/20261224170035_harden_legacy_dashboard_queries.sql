-- Keep the legacy RPC signatures and scope every ticket query to active profiles.

create or replace function public.dashboard_por_estado(
  p_desde timestamptz default null, p_hasta timestamptz default null, p_mesa_ids int[] default null, p_categoria_id int default null
) returns table (estado public.estado_ticket, cnt bigint)
language sql security definer set search_path = '' as $$
  select t.estado, count(*)::bigint from public.tickets t
  where (p_desde is null or t.creado_en >= p_desde)
    and (p_hasta is null or t.creado_en <= p_hasta)
    and (p_mesa_ids is null or t.mesa_id = any(p_mesa_ids))
    and (p_categoria_id is null or t.categoria_id = p_categoria_id)
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.activo
    )
    and (public.is_jefe_admin() or public.puede_ver_ticket(t.id))
  group by t.estado order by 2 desc;
$$;

create or replace function public.dashboard_por_prioridad(
  p_desde timestamptz default null, p_hasta timestamptz default null, p_mesa_ids int[] default null, p_categoria_id int default null
) returns table (prioridad public.prioridad_ticket, cnt bigint)
language sql security definer set search_path = '' as $$
  select t.prioridad, count(*)::bigint from public.tickets t
  where (p_desde is null or t.creado_en >= p_desde)
    and (p_hasta is null or t.creado_en <= p_hasta)
    and (p_mesa_ids is null or t.mesa_id = any(p_mesa_ids))
    and (p_categoria_id is null or t.categoria_id = p_categoria_id)
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.activo
    )
    and (public.is_jefe_admin() or public.puede_ver_ticket(t.id))
  group by t.prioridad order by 2 desc;
$$;

create or replace function public.dashboard_evolucion(
  p_dias int default 30, p_mesa_ids int[] default null, p_categoria_id int default null
) returns table (dia date, mesa_id int, cnt bigint)
language sql security definer set search_path = '' as $$
  select t.creado_en::date as dia, t.mesa_id, count(*)::bigint
  from public.tickets t
  where t.creado_en >= now() - (p_dias || ' days')::interval
    and (p_mesa_ids is null or t.mesa_id = any(p_mesa_ids))
    and (p_categoria_id is null or t.categoria_id = p_categoria_id)
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.activo
    )
    and (public.is_jefe_admin() or public.puede_ver_ticket(t.id))
  group by 1,2 order by 1,2;
$$;

create or replace function public.dashboard_carga_horaria(
  p_desde timestamptz default null, p_hasta timestamptz default null, p_mesa_ids int[] default null
) returns table (dow int, hour int, cnt bigint)
language sql security definer set search_path = '' as $$
  with buckets as (
    select
      ((extract(dow from t.creado_en)::int + 6) % 7) as dow,
      extract(hour from t.creado_en)::int as hour
    from public.tickets t
    where ((extract(dow from t.creado_en)::int + 6) % 7) between 0 and 4
      and extract(hour from t.creado_en)::int between 7 and 21
      and (p_desde is null or t.creado_en >= p_desde)
      and (p_hasta is null or t.creado_en <= p_hasta)
      and (p_mesa_ids is null or t.mesa_id = any(p_mesa_ids))
      and exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.activo
      )
      and (public.is_jefe_admin() or public.puede_ver_ticket(t.id))
  )
  select dow, hour, count(*)::bigint from buckets group by 1,2 order by 1,2;
$$;

create or replace function public.dashboard_picos_prediccion(
  p_dias int default 30,
  p_mesa_ids int[] default null,
  p_categoria_id int default null
) returns table (
  dow int,
  hour int,
  mesa_id int,
  mesa_nombre text,
  avg_cnt numeric,
  forecast_cnt numeric,
  nivel text,
  es_pico boolean
)
language plpgsql security definer set search_path = '' as $$
declare
  v_weeks numeric;
begin
  v_weeks := greatest(p_dias / 7.0, 1);

  return query
  with hist as (
    select
      ((extract(dow from t.creado_en)::int + 6) % 7) as dow,
      extract(hour from t.creado_en)::int as hour,
      t.mesa_id,
      count(*)::numeric as cnt
    from public.tickets t
    where t.creado_en >= now() - (p_dias || ' days')::interval
      and ((extract(dow from t.creado_en)::int + 6) % 7) between 0 and 4
      and extract(hour from t.creado_en)::int between 7 and 21
      and (p_mesa_ids is null or t.mesa_id = any(p_mesa_ids))
      and (p_categoria_id is null or t.categoria_id = p_categoria_id)
      and exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.activo
      )
      and (public.is_jefe_admin() or public.puede_ver_ticket(t.id))
    group by 1,2,3
  ),
  agg as (
    select
      h.dow, h.hour, h.mesa_id,
      h.cnt / v_weeks as avg_cnt
    from hist h
  ),
  -- factor estacional mensual simple: ratio mes actual vs promedio anual (últimos 12 meses)
  estacional as (
    select
      coalesce(
        (select count(*)::numeric from public.tickets t2
          where extract(month from t2.creado_en) = extract(month from now())
            and t2.creado_en >= now() - interval '12 months'
            and (p_mesa_ids is null or t2.mesa_id = any(p_mesa_ids))
            and (p_categoria_id is null or t2.categoria_id = p_categoria_id)
            and exists (
              select 1 from public.profiles p
              where p.id = (select auth.uid()) and p.activo
            )
            and (public.is_jefe_admin() or public.puede_ver_ticket(t2.id))
        ) / nullif(
          (select count(*)::numeric / 12 from public.tickets t3
            where t3.creado_en >= now() - interval '12 months'
              and (p_mesa_ids is null or t3.mesa_id = any(p_mesa_ids))
              and (p_categoria_id is null or t3.categoria_id = p_categoria_id)
              and exists (
                select 1 from public.profiles p
                where p.id = (select auth.uid()) and p.activo
              )
              and (public.is_jefe_admin() or public.puede_ver_ticket(t3.id))
          ), 0),
        1
      ) as factor
  ),
  ranked as (
    select
      a.dow, a.hour, a.mesa_id,
      round(a.avg_cnt, 2) as avg_cnt,
      round(a.avg_cnt * (select factor from estacional), 2) as forecast_cnt
    from agg a
  ),
  with_nivel as (
    select
      r.*,
      case
        when r.forecast_cnt >= 10 then 'pico'
        when r.forecast_cnt >= 6 then 'alta'
        when r.forecast_cnt >= 3 then 'media'
        else 'baja'
      end as nivel
    from ranked r
  )
  select
    w.dow, w.hour, w.mesa_id,
    m.nombre as mesa_nombre,
    w.avg_cnt, w.forecast_cnt, w.nivel,
    (w.nivel in ('alta','pico')) as es_pico
  from with_nivel w
  left join public.mesas m on m.id = w.mesa_id
  order by w.forecast_cnt desc, w.dow, w.hour
  limit 60;
end; $$;

create or replace function public.dashboard_picos_resumen(
  p_dias int default 30,
  p_mesa_ids int[] default null
) returns table (
  mesa_id int,
  mesa_nombre text,
  avg_dia numeric,
  forecast_7d numeric,
  forecast_30d numeric,
  peak_hour int,
  peak_dow int
)
language sql security definer set search_path = '' as $$
  with hist as (
    select t.mesa_id,
           count(*)::numeric as cnt,
           extract(hour from t.creado_en)::int as hr,
           ((extract(dow from t.creado_en)::int + 6) % 7) as dow
    from public.tickets t
    where t.creado_en >= now() - (p_dias || ' days')::interval
      and (p_mesa_ids is null or t.mesa_id = any(p_mesa_ids))
      and exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.activo
      )
      and (public.is_jefe_admin() or public.puede_ver_ticket(t.id))
    group by t.mesa_id, hr, dow
  ),
  por_mesa as (
    select mesa_id,
           sum(cnt) / greatest(p_dias,1)::numeric as avg_dia,
           -- hora y dow con más volumen
           (array_agg(hr order by cnt desc))[1] as peak_hour,
           (array_agg(dow order by cnt desc))[1] as peak_dow
    from hist group by mesa_id
  )
  select
    pm.mesa_id, m.nombre as mesa_nombre,
    round(pm.avg_dia,1) as avg_dia,
    round(pm.avg_dia * 7,0) as forecast_7d,
    round(pm.avg_dia * 30,0) as forecast_30d,
    pm.peak_hour, pm.peak_dow
  from por_mesa pm left join public.mesas m on m.id = pm.mesa_id
  order by avg_dia desc;
$$;

create or replace function public.dashboard_patrones_categoria(
  p_dias int default 30,
  p_mesa_ids int[] default null
) returns table (
  categoria_id int,
  subcategoria text,
  dominio text,
  cnt_actual bigint,
  cnt_previo bigint,
  variacion_pct numeric,
  share_pct numeric,
  tendencia text
)
language sql security definer set search_path = '' as $$
  with actual as (
    select t.categoria_id, count(*)::bigint as cnt
    from public.tickets t
    where t.creado_en >= now() - (p_dias || ' days')::interval
      and (p_mesa_ids is null or t.mesa_id = any(p_mesa_ids))
      and exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.activo
      )
      and (public.is_jefe_admin() or public.puede_ver_ticket(t.id))
    group by t.categoria_id
  ),
  previo as (
    select t.categoria_id, count(*)::bigint as cnt
    from public.tickets t
    where t.creado_en >= now() - (p_dias*2 || ' days')::interval
      and t.creado_en < now() - (p_dias || ' days')::interval
      and (p_mesa_ids is null or t.mesa_id = any(p_mesa_ids))
      and exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.activo
      )
      and (public.is_jefe_admin() or public.puede_ver_ticket(t.id))
    group by t.categoria_id
  ),
  total_actual as (
    select coalesce(sum(cnt),0)::numeric as tot from actual
  )
  select
    coalesce(a.categoria_id, p.categoria_id) as categoria_id,
    c.subcategoria,
    c.dominio,
    coalesce(a.cnt,0) as cnt_actual,
    coalesce(p.cnt,0) as cnt_previo,
    case when coalesce(p.cnt,0)=0 then
      case when coalesce(a.cnt,0)>0 then 100 else 0 end
      else round((coalesce(a.cnt,0) - p.cnt)::numeric / p.cnt * 100, 1)
    end as variacion_pct,
    case when (select tot from total_actual)=0 then 0
      else round(coalesce(a.cnt,0)::numeric / (select tot from total_actual) * 100, 1)
    end as share_pct,
    case
      when coalesce(a.cnt,0) = 0 then 'sin_demanda'
      when coalesce(p.cnt,0)=0 and coalesce(a.cnt,0) >= 5 then 'nueva_alta'
      when coalesce(p.cnt,0) > 0 and (coalesce(a.cnt,0)::numeric / p.cnt) >= 1.5 then 'al_alza'
      when coalesce(p.cnt,0) > 0 and (coalesce(a.cnt,0)::numeric / p.cnt) <= 0.6 then 'a_la_baja'
      else 'estable'
    end as tendencia
  from actual a
  full join previo p on p.categoria_id = a.categoria_id
  join public.ticket_categories c on c.id = coalesce(a.categoria_id, p.categoria_id)
  order by coalesce(a.cnt,0) desc
  limit 30;
$$;

-- Keep legacy return contracts while using the scoped calculations shipped in PR #85.
create or replace function public.dashboard_kpis(
  p_desde timestamptz default null,
  p_hasta timestamptz default null,
  p_mesa_ids int[] default null,
  p_categoria_id int default null
)
returns table (
  abiertos bigint, total bigint, sla_riesgo bigint, ttr_horas numeric,
  ingresados_hoy bigint, sla_vencidos bigint, sla_por_vencer bigint
)
language sql stable security invoker set search_path = '' as $$
  select k.abiertos, k.total, k.sla_riesgo, k.ttr_horas, k.ingresados_hoy,
    k.sla_vencidos, k.sla_por_vencer
  from public.dashboard_kpis_filtrado(p_desde, p_hasta, p_mesa_ids, p_categoria_id) k;
$$;

create or replace function public.dashboard_kpis_compat(
  p_desde timestamptz default null,
  p_hasta timestamptz default null,
  p_mesa_ids int[] default null,
  p_categoria_id int default null
)
returns table (
  abiertos bigint, total bigint, sla_riesgo bigint, ttr_horas numeric, ingresados_hoy bigint
)
language sql stable security invoker set search_path = '' as $$
  select k.abiertos, k.total, k.sla_riesgo, k.ttr_horas, k.ingresados_hoy
  from public.dashboard_kpis(p_desde, p_hasta, p_mesa_ids, p_categoria_id) k;
$$;

revoke execute on function
  public.dashboard_kpis(timestamptz, timestamptz, integer[], integer),
  public.dashboard_kpis_compat(timestamptz, timestamptz, integer[], integer),
  public.dashboard_por_estado(timestamptz, timestamptz, integer[], integer),
  public.dashboard_por_prioridad(timestamptz, timestamptz, integer[], integer),
  public.dashboard_evolucion(integer, integer[], integer),
  public.dashboard_carga_horaria(timestamptz, timestamptz, integer[]),
  public.dashboard_picos_prediccion(integer, integer[], integer),
  public.dashboard_picos_resumen(integer, integer[]),
  public.dashboard_patrones_categoria(integer, integer[])
from public, anon;

grant execute on function
  public.dashboard_kpis(timestamptz, timestamptz, integer[], integer),
  public.dashboard_kpis_compat(timestamptz, timestamptz, integer[], integer),
  public.dashboard_por_estado(timestamptz, timestamptz, integer[], integer),
  public.dashboard_por_prioridad(timestamptz, timestamptz, integer[], integer),
  public.dashboard_evolucion(integer, integer[], integer),
  public.dashboard_carga_horaria(timestamptz, timestamptz, integer[]),
  public.dashboard_picos_prediccion(integer, integer[], integer),
  public.dashboard_picos_resumen(integer, integer[]),
  public.dashboard_patrones_categoria(integer, integer[])
to authenticated, service_role;
