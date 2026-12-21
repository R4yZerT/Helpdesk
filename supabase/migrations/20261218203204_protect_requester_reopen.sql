-- Guard the caller's input before the history trigger changes resolution dates.
alter function public.guard_requester_cancellation() rename to guard_requester_ticket_transition;

create or replace function public.guard_requester_ticket_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  excluded constant text[] := array['estado', 'prioridad_peso', 'search_vector'];
  requester boolean := auth.uid() is not distinct from old.usuario_id;
begin
  if old.estado = 'cerrado' and not requester then
    raise exception 'Solo el solicitante puede reabrir su ticket cerrado' using errcode = '42501';
  end if;

  if requester and
     (pg_catalog.to_jsonb(new) - excluded) is distinct from
     (pg_catalog.to_jsonb(old) - excluded) then
    if old.estado = 'cerrado' then
      raise exception 'La reapertura solo puede cambiar el estado' using errcode = '42501';
    end if;
    raise exception 'La cancelación solo puede cambiar el estado' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger tickets_guard_requester_reopen
before update of estado on public.tickets
for each row
when (old.estado = 'cerrado' and new.estado = 'devuelto')
execute function public.guard_requester_ticket_transition();
