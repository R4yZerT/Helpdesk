import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import { credenciales, loginComo } from './helpers';

const mesa = Number(process.env.E2E_SCOPE_MESA);
const other = Number(process.env.E2E_SCOPE_OTHER);
test.skip(!mesa || !other, 'Requiere dos dependencias de prueba aisladas.');

test('Realtime respeta la mesa, actualiza KPI, genera alertas y permite marcar avisos propios', async ({ page }) => {
  test.setTimeout(100_000);
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;
  const roles = ['E2E_TEST', 'E2E_JEFE', 'E2E_ADMIN', 'E2E_TECNICO'];
  const clients = roles.map(() =>
    createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }));
  const [owner, chief, admin, technician] = clients;
  const events = [new Set<string>(), new Set<string>()];
  const manager = credenciales('E2E_JEFE')!;
  const tag = randomUUID();
  try {
    for (const [i, role] of roles.entries()) {
      const account = credenciales(role)!;
      const { error } = await clients[i].auth.signInWithPassword({ email: account.user, password: account.pass });
      if (error) throw error;
    }
    await loginComo(page, manager.user, manager.pass);
    const total = page.getByTestId('dashboard-total');
    await expect(total).toBeVisible();
    const before = Number(await total.innerText());
    const { data: category, error } = await owner.from('ticket_categories').select('id').eq('activa', true).limit(1).single();
    if (error) throw error;
    await Promise.all([chief, admin].map((client, i) => new Promise<void>((resolve, reject) => {
      client.channel('scope-' + tag + i)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tickets' },
          ({ new: row }) => { if (row.asunto.includes(tag)) events[i].add(row.id); })
        .subscribe(status => {
          if (status === 'SUBSCRIBED') resolve();
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(new Error(status));
        });
    })));
    const insert = async (id: number) => {
      const result = await owner.rpc('create_ticket_once', {
        p_clave: randomUUID(), p_mesa_id: id, p_categoria_id: category!.id,
        p_asunto: 'QA ' + tag, p_descripcion: 'Prueba sintética de publicación y aislamiento.', p_prioridad: 'alta',
      });
      if (result.error) throw result.error;
      return result.data[0].id as string;
    };
    const outside = await insert(other);
    const own: string[] = [];
    for (let i = 0; i < 8; i++) own.push(await insert(mesa));
    await expect.poll(() => events[0].size, { timeout: 20000 }).toBe(8);
    await expect.poll(() => events[1].size).toBe(1);
    expect(events[1].has(outside)).toBe(true);
    expect(events[0].has(outside)).toBe(false);
    await expect(total).toHaveText(String(before + 8), { timeout: 20000 });
    const opened = await technician.from('tickets').update({ estado: 'en_proceso' })
      .eq('id', own[0]).select('estado').single();
    expect(opened.error).toBeNull();
    const notice = await owner.from('notificaciones').select('id')
      .eq('ticket_id', own[0]).eq('tipo', 'cambio_estado').single();
    expect(notice.error).toBeNull();
    const forbidden = await admin.from('notificaciones').update({ leida: true })
      .eq('id', notice.data!.id).select('id');
    expect(forbidden.data).toEqual([]);
    const readOne = await owner.from('notificaciones').update({ leida: true })
      .eq('id', notice.data!.id).select('leida').single();
    expect(readOne.data?.leida).toBe(true);
    await page.getByLabel('Alertas IA', { exact: true }).click();
    await page.getByRole('button', { name: 'Generar alertas' }).click();
    const alert = page.getByText(/^Pico inusual en /).filter({ visible: true }).first();
    await expect(alert).toBeVisible({ timeout: 15000 });
    const message = await alert.innerText();
    const { data: hidden, error: denied } = await admin.from('alertas_ia').select('id').eq('mesa_id', mesa);
    expect(denied).toBeNull();
    expect(hidden).toEqual([]);
    await page.getByText('Marcar vista', { exact: true }).filter({ visible: true }).first().click();
    await expect(alert).not.toBeVisible();
    const bell = page.getByRole('button', { name: /Notificaciones [1-9]/ });
    await expect(bell).toBeVisible({ timeout: 15000 });
    await bell.click();
    await expect(page.getByText(message, { exact: true }).filter({ visible: true })).toBeVisible();
    await page.getByText('Marcar todas leídas').click();
    await expect(page.getByLabel('Notificaciones sin nuevas')).toBeVisible();
    const read = await chief.from('notificaciones').select('leida').eq('cuerpo', message).single();
    expect(read.data?.leida).toBe(true);
    const marked = await chief.from('alertas_ia').select('estado').eq('mensaje', message).single();
    expect(marked.data?.estado).toBe('vista');
    expect(events[0]).toEqual(new Set(own));
    expect(events[1]).toEqual(new Set([outside]));

    await page.getByLabel('Notificaciones sin nuevas').click();
    await page.getByLabel('Supervisión', { exact: true }).click();
    const inbox = page.getByTestId('supervision-inbox');
    const search = inbox.getByLabel('Buscar solicitudes');
    const numbers = await owner.from('tickets').select('id,numero').in('id', [own[1], outside]);
    expect(numbers.error).toBeNull();
    const numberOf = (id: string) => '#' + numbers.data!.find(row => row.id === id)!.numero;
    await search.fill(numberOf(outside));
    await expect(inbox.getByText('Sin resultados')).toBeVisible();
    await search.fill(numberOf(own[1]));
    await expect(inbox.getByTestId('ticket-inbox-total')).toHaveText('1 ticket');
    await expect(inbox.getByTestId('ticket-inbox-status')).toHaveText(/abierto/i);
    const changed = await technician.from('tickets').update({ estado: 'en_proceso' })
      .eq('id', own[1]).select('estado').single();
    expect(changed.error).toBeNull();
    await expect(inbox.getByTestId('ticket-inbox-status')).toHaveText(/en proceso/i, { timeout: 15000 });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(search).toHaveValue(numberOf(own[1]));
    await expect(inbox.getByTestId('ticket-inbox-row')).toHaveCount(1);
    await inbox.getByTestId('ticket-inbox-row').click();
    await expect(page.getByTestId('ticket-detail-status')).toHaveText(/en proceso/i);
    await page.getByRole('button', { name: 'Reasignar ticket' }).click();
    await expect(page.getByRole('button', { name: /^Asignar a:/ })).toBeVisible();
    await page.getByRole('button', { name: /^Asignar a:/ }).click();
    await page.getByRole('button', { name: 'Cola de la dependencia', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar reasignación' }).click();
    await expect.poll(async () => {
      const result = await chief.from('tickets').select('tecnico_asignado_id').eq('id', own[1]).single();
      return result.data?.tecnico_asignado_id;
    }).toBeNull();
    await page.getByLabel('Volver a bandeja').click();
    await expect(search).toHaveValue(numberOf(own[1]));
    await expect(inbox.getByTestId('ticket-inbox-total')).toHaveText('1 ticket');
    await inbox.getByRole('button', { name: 'Filtros', exact: true }).click();
    await inbox.getByRole('button', { name: /^Asignación:/ }).click();
    await page.getByRole('button', { name: 'Asignados', exact: true }).click();
    await expect(inbox.getByText('Sin resultados')).toBeVisible();
    await inbox.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();
    await expect(inbox.getByTestId('ticket-inbox-total')).toHaveText('1 ticket');
  } finally {
    await Promise.all(clients.map(async client => {
      await client.removeAllChannels();
      await client.auth.signOut({ scope: 'local' });
    }));
  }
});

test('un jefe general puede acotar la supervisión a una dependencia', async ({ page }) => {
  const account = credenciales('E2E_JEFE_GENERAL');
  test.skip(!account, 'Requiere un jefe general local');
  await loginComo(page, account!.user, account!.pass);
  await page.getByLabel('Supervisión', { exact: true }).click();
  const inbox = page.getByTestId('supervision-inbox');
  await expect(inbox.getByText('Todas las dependencias')).toBeVisible();
  await inbox.getByRole('button', { name: /^Dependencia:/ }).click();
  await page.getByRole('button', { name: 'TIC', exact: true }).click();
  await expect(inbox.getByTestId('ticket-inbox-total')).toHaveText(/1 filtro/);
  await inbox.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(inbox.getByRole('button', { name: /^Dependencia: Todas/ })).toBeVisible();
});
