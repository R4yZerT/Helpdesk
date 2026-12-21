-- Authority for profile roles remains in public.profiles.
-- Only administrative Auth provisioning supplies role and identity metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, rol, activo, email, cedula)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'nombre',
      split_part(new.email, '@', 1), 'Usuario'),
    case new.raw_app_meta_data->>'helpdesk_role'
      when 'tecnico' then 'tecnico'::public.rol_usuario
      when 'jefe' then 'jefe'::public.rol_usuario
      when 'administrador' then 'administrador'::public.rol_usuario
      else 'usuario'::public.rol_usuario
    end,
    true,
    lower(new.email),
    nullif(new.raw_app_meta_data->>'helpdesk_cedula', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Staff and ordinary users share the database role authenticated. The trigger
-- limits changed columns while preserving the existing admin RLS policy.
alter table public.profiles enable row level security;
grant select, update on public.profiles to authenticated, service_role;

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and activo)
  with check (id = (select auth.uid()) and activo);

create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  editable_fields constant text[] := array['full_name', 'email', 'telefono', 'avatar_url'];
begin
  if (pg_catalog.to_jsonb(new) - editable_fields)
      is distinct from (pg_catalog.to_jsonb(old) - editable_fields)
     and current_user not in ('postgres', 'supabase_admin', 'service_role')
     and not public.is_admin() then
    raise exception 'Solo un administrador activo puede cambiar atributos protegidos del perfil'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_profile_update() from public, anon, authenticated;

create trigger profiles_guard_update
before update on public.profiles
for each row execute function public.guard_profile_update();
