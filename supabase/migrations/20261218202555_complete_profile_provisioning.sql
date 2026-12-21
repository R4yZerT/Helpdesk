grant select on public.mesas to service_role;

-- Auth creates an ordinary profile. The administrative caller completes
-- provisioning explicitly after GoTrue returns the user ID.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, rol, activo, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'nombre',
      split_part(new.email, '@', 1), 'Usuario'),
    'usuario',
    true,
    lower(new.email)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_validate_password on auth.users;
drop function if exists public.validate_password_hook();

-- Before User Created receives a user object without the plaintext password.
-- GoTrue enforces its native password policy. Reject credentials in metadata,
-- which is persisted and can be exposed to the user in their session.
create function public.validate_password_hook(event jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  if pg_catalog.jsonb_typeof(event->'user') is distinct from 'object' then
    return '{"error":{"http_code":400,"message":"Solicitud de alta inválida"}}'::jsonb;
  end if;

  if (event->'user'->'user_metadata') ? 'password' then
    return '{"error":{"http_code":400,"message":"La contraseña debe enviarse en el campo de autenticación"}}'::jsonb;
  end if;

  return '{}'::jsonb;
end;
$$;

revoke all on function public.validate_password_hook(jsonb) from public, anon, authenticated, service_role;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.validate_password_hook(jsonb) to supabase_auth_admin;
