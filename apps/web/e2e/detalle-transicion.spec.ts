// RF-13 — El formulario pide solución al cerrar el ticket.
import { test, expect } from '@playwright/test';
import { abrirPrimerTicket, credenciales, loginComo } from './helpers';

const credentials = credenciales('E2E_TECNICO');
test.skip(!credentials, 'Requiere E2E_TECNICO_USER / E2E_TECNICO_PASS');

test('cerrar el ticket pide la solución', async ({ page }) => {
  await loginComo(page, credentials!.user, credentials!.pass);
  test.skip(!(await abrirPrimerTicket(page)), 'Requiere un ticket asignado');
  const change = page.getByRole('button', { name: 'Cambiar estado', exact: true });
  test.skip(!(await change.isVisible()), 'Requiere un ticket con transición disponible');
  await change.click();
  await expect(page.getByLabel('Solución aplicada')).toHaveCount(0);
  await page.getByRole('button', { name: /^Acción:/ }).click();
  const close = page.getByRole('button', { name: 'Cerrar ticket', exact: true });
  test.skip(!(await close.isVisible()), 'Requiere un ticket que se pueda cerrar');
  await close.click();
  await expect(page.getByLabel('Solución aplicada')).toBeVisible();
});
