import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { credenciales, loginComo } from './helpers';

test.skip(process.env.E2E_LOCAL_SUPABASE !== '1', 'Requiere Supabase local con fixtures E2E');

const requester = credenciales('E2E_TEST');
const technician = credenciales('E2E_TECNICO');
const solution = 'Se restableció la conexión de red y se verificó el servicio.';

test.describe.configure({ timeout: 90_000 });

async function newTicket(page: Page, title: string) {
  if (!requester) throw new Error('Faltan las credenciales locales del solicitante.');
  await loginComo(page, requester.user, requester.pass);
  await page.getByLabel('Crear nueva solicitud').click();
  await page.getByPlaceholder('Ej: No enciende el equipo del aula 301').fill(title);
  await page.getByPlaceholder(/Describe el problema con detalle/).fill(
    'El equipo del aula perdió la conexión de red durante la jornada de pruebas.',
  );
  await page.getByRole('button', { name: /^Dependencia \*/ }).click();
  await page.getByRole('button', { name: 'TIC', exact: true }).click();
  await page.getByRole('button', { name: /^Categoría \*/ }).click();
  await page.getByRole('button', { name: 'Conectividad y redes', exact: true }).click();
  await expect(page.getByText(/20 caracteres/i)).toHaveCount(0);
  await page.getByLabel('Crear solicitud').click();
  await expect(page.getByText('Solicitud creada', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Entendido' }).click();
  await page.getByText(title, { exact: true }).filter({ visible: true }).click();
  await expect(page.getByText(title, { exact: true }).filter({ visible: true })).toBeVisible();
}

async function expectStateChange(page: Page, label: string, state: string) {
  const [response] = await Promise.all([
    page.waitForResponse((response) =>
      new URL(response.url()).pathname === '/rest/v1/tickets'
      && response.request().method() === 'PATCH'
      && response.request().postDataJSON()?.estado === state),
    page.getByText(label, { exact: true }).filter({ visible: true }).click(),
  ]);
  expect(response.ok()).toBe(true);
  const result = await response.json();
  const ticket = Array.isArray(result) ? result[0] : result;
  expect(ticket?.estado).toBe(state);
  return ticket;
}

async function logout(page: Page) {
  await page.getByLabel('Cerrar sesión').click();
  await expect(page.getByLabel('Ingresar')).toBeVisible();
}

test('el solicitante crea un ticket asignado, lo encuentra y lo cancela', async ({ page }) => {
  const title = `E2E cancelar ${randomUUID()}`;
  await newTicket(page, title);
  await expect(page.getByTestId('ticket-detail-technician')).toContainText('Técnico E2E');
  await expect(page.getByTestId('ticket-detail-status')).toHaveCount(1);
  await expect(page.getByTestId('ticket-detail-dependency')).toHaveCount(1);
  await expect(page.getByTestId('ticket-detail-sla')).toContainText('% del plazo consumido');
  await page.getByText('Cancelar solicitud', { exact: true }).click();
  await expectStateChange(page, 'Sí, cerrar', 'cerrado');
  await expect(page.getByText('Reabrir ticket', { exact: true })).toBeVisible();
});

test('el técnico cierra el ticket y el solicitante lo reabre con historial', async ({ page }) => {
  if (!requester || !technician) throw new Error('Faltan las credenciales locales del ciclo de tickets.');
  const title = `E2E reabrir ${randomUUID()}`;
  await newTicket(page, title);
  const number = await page.getByText(/^#\d+$/).first().innerText();
  await logout(page);

  await loginComo(page, technician.user, technician.pass);
  const search = page.waitForRequest(request => request.url().includes('/rest/v1/tickets?') &&
    new URL(request.url()).searchParams.get('or')?.includes('numero.eq.') === true);
  await page.getByLabel('Buscar solicitudes').fill(number);
  await search;
  await page.getByText(title, { exact: true }).filter({ visible: true }).click();
  await expect(page.getByTestId('ticket-detail-status')).toHaveCount(1);
  await expect(page.getByTestId('ticket-detail-dependency')).toHaveCount(1);
  await expect(page.getByTestId('ticket-detail-sla')).toContainText('% del plazo consumido');
  await page.getByRole('button', { name: 'Cambiar estado', exact: true }).click();
  await page.getByRole('button', { name: /^Acción:/ }).click();
  await page.getByRole('button', { name: 'Iniciar atención', exact: true }).click();
  await expectStateChange(page, 'Guardar cambio', 'en_proceso');
  await expect(page.getByRole('button', { name: /^Acción:/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Cambiar estado' }).click();
  await page.getByRole('button', { name: /^Acción:/ }).click();
  await page.getByRole('button', { name: 'Cerrar ticket', exact: true }).click();
  await page.getByLabel('Solución aplicada').fill(solution);
  const closed = await expectStateChange(page, 'Guardar cambio', 'cerrado');
  expect(closed.solucion_aplicada).toBe(solution);
  await expect(page.getByLabel('Solución aplicada')).toHaveCount(0);
  await logout(page);

  await loginComo(page, requester.user, requester.pass);
  await page.getByText(title, { exact: true }).filter({ visible: true }).click();
  const reopened = await expectStateChange(page, 'Reabrir ticket', 'devuelto');
  expect(reopened.solucion_aplicada).toBe(solution);
  await page.getByText(/^Historial \(/).click();
  await expect(page.getByText('Cerrado → Devuelto', { exact: true })).toBeVisible();
});

test('el solicitante distingue BETO de las reglas y conserva su categoría manual', async ({ page }) => {
  if (!requester) throw new Error('Faltan las credenciales locales del solicitante.');
  let disponible = true;
  await page.route('**/classify', route => disponible
    ? route.fulfill({ json: { dominio: 'tic', subcategoria: 'Correo electrónico', confianza: 0.84 } })
    : route.abort());
  await loginComo(page, requester.user, requester.pass);
  await page.getByLabel('Crear nueva solicitud').click();
  await page.getByRole('button', { name: /^Dependencia \*/ }).click();
  await page.getByRole('button', { name: 'TIC', exact: true }).click();
  await page.getByRole('button', { name: /^Categoría \*/ }).click();
  await page.getByRole('button', { name: 'Conectividad y redes', exact: true }).click();
  const asunto = page.getByPlaceholder('Ej: No enciende el equipo del aula 301');
  const sugerencia = page.getByTestId('ticket-create-suggestion');
  await asunto.fill('No puedo acceder al correo de la oficina');
  await expect(sugerencia).toContainText('modelo BETO · 84% de confianza');
  await expect(sugerencia.getByRole('button', { name: 'Aplicar sugerencia' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Categoría \*/ })).toContainText('Conectividad y redes');
  disponible = false;
  await asunto.fill('Sin conexión a internet en la oficina');
  await expect(sugerencia).toContainText('reglas locales');
  await expect(sugerencia).not.toContainText('BETO');
  await expect(page.getByRole('button', { name: /^Categoría \*/ })).toContainText('Conectividad y redes');
});
