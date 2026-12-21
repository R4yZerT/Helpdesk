import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const db = new PGlite();
const owner = '11111111-1111-4111-8111-111111111111';
const admin = '22222222-2222-4222-8222-222222222222';
const inactive = '33333333-3333-4333-8333-333333333333';

async function asUser(id: string, run: () => Promise<void>) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  await db.exec('set role authenticated');
  try {
    await run();
  } finally {
    await db.exec('reset role');
  }
}

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create role supabase_auth_admin;
    create schema auth;
    create schema storage;
    create table auth.users (
      id uuid primary key, email text, raw_user_meta_data jsonb, raw_app_meta_data jsonb
    );
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    create table storage.buckets (
      id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
    );
    create table storage.objects (bucket_id text, owner uuid);
  `);
  const migrations = [
    '20260820150246_ticket_categories.sql',
    '20260820150319_schema_inicial.sql',
    '20260903135212_rename_empleado_to_usuario.sql',
    '20260908120000_add_cedula_email_profiles.sql',
    '20260914000000_rf27_perfil_telefono_avatar.sql',
    '20260915000000_fix_profiles_rls_recursion.sql',
    '20261218195902_harden_profile_privileges.sql',
    '20261218202555_complete_profile_provisioning.sql',
  ];
  for (const filename of migrations) {
    await db.exec(readFileSync(new URL(`../../supabase/migrations/${filename}`, import.meta.url), 'utf8'));
  }
  await db.exec(`
    insert into public.mesas (id, nombre) values (901, 'Mesa de prueba');
    insert into auth.users values
      ('${owner}', 'owner@test.local', '{"full_name":"Perfil propio","rol":"jefe"}', '{}'),
      ('${admin}', 'admin@test.local', '{"full_name":"Administrador"}',
        '{"helpdesk_role":"administrador","helpdesk_cedula":"1234567"}'),
      ('${inactive}', 'inactive@test.local', '{"full_name":"Perfil inactivo"}',
        '{"helpdesk_role":"valor-desconocido"}');
    update public.profiles set activo = false where id = '${inactive}';
    set role service_role;
    update public.profiles set rol = 'administrador', cedula = '1234567' where id = '${admin}';
    reset role;
  `);
}, 30_000);

afterAll(async () => { await db.close(); });

describe('Seguridad de perfiles', () => {
  it('asigna el rol ordinario por defecto y conserva la escritura explícita del servicio', async () => {
    const result = await db.query('select id, rol, cedula from public.profiles order by id');
    expect(result.rows).toEqual([
      { id: owner, rol: 'usuario', cedula: null },
      { id: admin, rol: 'administrador', cedula: '1234567' },
      { id: inactive, rol: 'usuario', cedula: null },
    ]);
  });

  it('permite editar campos personales del perfil propio activo', async () => {
    await asUser(owner, async () => {
      const result = await db.query(
        'update public.profiles set full_name = $1, telefono = $2 where id = $3 returning full_name, telefono',
        ['Nombre actualizado', '12345678', owner],
      );
      expect(result.rows).toEqual([{ full_name: 'Nombre actualizado', telefono: '12345678' }]);
    });
  });

  it.each([
    "rol = 'tecnico'",
    'mesa_id = 901',
    'activo = false',
    "cedula = '2345678'",
  ])('deniega un cambio de atributo protegido (%s)', async (assignment) => {
    await asUser(owner, async () => {
      await expect(db.query(
        `update public.profiles set ${assignment} where id = $1`, [owner],
      )).rejects.toMatchObject({ code: '42501' });
    });
  });

  it('limita la edición ordinaria a la fila propia y activa', async () => {
    await asUser(owner, async () => {
      const result = await db.query(
        'update public.profiles set full_name = $1 where id = $2 returning id', ['Otro nombre', admin],
      );
      expect(result.rows).toEqual([]);
    });
    await asUser(inactive, async () => {
      const result = await db.query(
        'update public.profiles set full_name = $1 where id = $2 returning id', ['Otro nombre', inactive],
      );
      expect(result.rows).toEqual([]);
    });
  });

  it('mantiene las escrituras del servicio administrativo sin sesión de usuario', async () => {
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
    await db.exec('set role service_role');
    try {
      const result = await db.query(
        'update public.profiles set mesa_id = 901 where id = $1 returning mesa_id', [inactive],
      );
      expect(result.rows).toEqual([{ mesa_id: 901 }]);
    } finally {
      await db.exec('reset role');
    }
  });

  it('permite a un administrador activo gestionar los atributos protegidos', async () => {
    await asUser(admin, async () => {
      const result = await db.query(
        "update public.profiles set activo = true, rol = 'tecnico', mesa_id = 901 where id = $1 returning rol, activo, mesa_id",
        [inactive],
      );
      expect(result.rows).toEqual([{ rol: 'tecnico', activo: true, mesa_id: 901 }]);
    });
  });
});
