import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

async function run() {
  const statusArgs = ['exec', 'supabase', 'status', '-o', 'json'];
  if (process.env.E2E_SUPABASE_WORKDIR) {
    statusArgs.push('--workdir', process.env.E2E_SUPABASE_WORKDIR);
  }
  const status = JSON.parse(execFileSync('pnpm', statusArgs, {
    encoding: 'utf8',
  }));
  const endpoint = new URL(status.API_URL);
  if (endpoint.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(endpoint.hostname)) {
    throw new Error('Las pruebas requieren un Supabase local en loopback.');
  }
  if (!status.ANON_KEY || !status.SERVICE_ROLE_KEY) {
    throw new Error('La instancia local no proporcionó las claves de prueba.');
  }

  const service = createClient(endpoint.origin, status.SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: mesa, error: mesaError } = await service
    .from('mesas').select('id').eq('nombre', 'TIC').eq('activa', true).single();
  if (mesaError || !mesa) throw new Error('El seed local debe incluir la mesa TIC activa.');

  const suffix = randomUUID();
  async function createActor(label: string, name: string) {
    const email = `e2e-${label}-${suffix}@example.com`;
    const password = randomBytes(24).toString('base64url') + 'Aa1!';
    const { data, error } = await service.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name: name },
    });
    if (error || !data.user) throw new Error(`No se pudo provisionar la cuenta local ${label}.`);
    return { id: data.user.id, email, password };
  }

  const requester = await createActor('solicitante', 'Solicitante E2E');
  const technician = await createActor('tecnico', 'Técnico E2E');
  const manager = await createActor('jefe', 'Jefe E2E');
  const generalManager = await createActor('jefe-general', 'Jefe general E2E');
  const admin = await createActor('admin', 'Administrador E2E');
  const general = await createActor('general', 'Administrador general E2E');
  const { data: other } = await service.from('mesas').select('id')
    .eq('dominio_categoria', 'general').eq('activa', true).single();
  if (!other) throw new Error('Se requieren dos mesas activas.');
  for (const [actor, rol, mesaId] of [
    [technician, 'tecnico', mesa.id], [manager, 'jefe', mesa.id], [admin, 'administrador', other.id],
    [general, 'administrador', null], [generalManager, 'jefe', null],
  ] as const) {
    const { error } = await service.from('profiles')
      .update({ rol, mesa_id: mesaId }).eq('id', actor.id).select('id').single();
    if (error) throw new Error(`No se pudo habilitar el rol local ${rol}.`);
  }

  const result = spawnSync('pnpm', [
    '--filter', 'web', 'test:e2e', '--project=chromium', '--workers=1',
    'login.spec.ts', 'auth-validacion.spec.ts', 'guardias.spec.ts', 'local-ticket-workflow.spec.ts', 'bandeja-filtros.spec.ts',
    'admin-usuarios.spec.ts', 'dashboard.spec.ts', 'realtime-scope.spec.ts',
  ], {
    stdio: 'inherit',
    env: {
      ...process.env,
      EXPO_PUBLIC_SUPABASE_URL: endpoint.origin,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY,
      EXPO_PUBLIC_BETO_URL: '',
      EXPO_PUBLIC_SENTRY_DSN: '',
      EXPO_NO_TELEMETRY: '1',
      EXPO_OFFLINE: '1',
      E2E_LOCAL_SUPABASE: '1',
      E2E_JEFE_GENERAL_USER: generalManager.email,
      E2E_JEFE_GENERAL_PASS: generalManager.password,
      E2E_JEFE_USER: manager.email,
      E2E_JEFE_PASS: manager.password,
      E2E_ADMIN_USER: admin.email,
      E2E_ADMIN_PASS: admin.password,
      E2E_GENERAL_USER: general.email,
      E2E_GENERAL_PASS: general.password,
      E2E_SCOPE_MESA: String(mesa.id),
      E2E_SCOPE_OTHER: String(other.id),
      E2E_TEST_USER: requester.email,
      E2E_TEST_PASS: requester.password,
      E2E_TECNICO_USER: technician.email,
      E2E_TECNICO_PASS: technician.password,
    },
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

run().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
