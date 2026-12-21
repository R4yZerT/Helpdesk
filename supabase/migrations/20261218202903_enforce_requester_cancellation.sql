-- Compare the incoming row before the history and SLA triggers update it.
create function public.guard_requester_cancellation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  excluded constant text[] := array['estado', 'prioridad_peso', 'search_vector'];
begin
  if auth.uid() = old.usuario_id and
     (pg_catalog.to_jsonb(new) - excluded) is distinct from
     (pg_catalog.to_jsonb(old) - excluded) then
    raise exception 'La cancelación solo puede cambiar el estado' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_requester_cancellation() from public, anon, authenticated;

create trigger tickets_guard_requester_cancellation
before update of estado on public.tickets
for each row
when (old.estado = 'abierto' and new.estado = 'cerrado')
execute function public.guard_requester_cancellation();

create or replace function public.ticket_fsm_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  permitido boolean := false;
  sol text;
begin
  if new.estado is not distinct from old.estado then
    return new;
  end if;

  case old.estado::text
    when 'abierto' then permitido := new.estado::text in ('en_proceso', 'programado', 'cerrado');
    when 'en_proceso' then permitido := new.estado::text in ('programado', 'solucionado', 'devuelto', 'cerrado');
    when 'programado' then permitido := new.estado::text in ('en_proceso', 'solucionado', 'cerrado');
    when 'solucionado' then permitido := new.estado::text in ('cerrado', 'devuelto');
    when 'devuelto' then permitido := new.estado::text in ('en_proceso', 'programado', 'cerrado');
    when 'cerrado' then permitido := new.estado::text = 'devuelto';
    else permitido := false;
  end case;

  if not permitido then
    raise exception 'Transición no permitida: % → %', old.estado, new.estado using errcode = '23514';
  end if;

  if old.estado::text = 'cerrado' and new.estado::text = 'devuelto' then
    if auth.uid() is null or auth.uid() <> old.usuario_id then
      raise exception 'Solo el solicitante puede reabrir su ticket cerrado' using errcode = '42501';
    end if;
    new.fecha_resolucion := null;
    return new;
  end if;

  if old.estado = 'abierto' and new.estado = 'cerrado' and auth.uid() = old.usuario_id then
    -- La cancelación conserva el historial, pero queda fuera del tiempo de resolución.
    new.fecha_resolucion := null;
    return new;
  end if;

  if new.estado::text in ('solucionado', 'cerrado') then
    sol := coalesce(nullif(btrim(new.solucion_aplicada, ' ' || chr(9) || chr(10) || chr(13)), ''), '');
    if char_length(sol) < 5 then
      raise exception 'Solución aplicada requerida (mín. 5 caracteres)' using errcode = '23514';
    end if;
    if char_length(sol) > 5000 then
      raise exception 'Solución máximo 5000 caracteres' using errcode = '23514';
    end if;
    new.solucion_aplicada := sol;
  end if;
  return new;
end;
$$;
