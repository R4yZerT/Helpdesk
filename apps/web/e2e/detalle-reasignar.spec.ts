// RF-14 — La reasignación exige un destino explícito.
import { test, expect } from '@playwright/test';
import { abrirPrimerTicket, credenciales, loginComo } from './helpers';

const credentials = credenciales('E2E_TECNICO');
test.skip(!credentials, 'Requiere E2E_TECNICO_USER / E2E_TECNICO_PASS');

test('exige elegir una dependencia y un destino', async ({ page }) => {
  await loginComo(page, credentials!.user, credentials!.pass);
  test.skip(!(await abrirPrimerTicket(page)), 'Requiere un ticket asignado');
  await page.getByRole('button', { name: 'Reasignar', exact: true }).click();
  const save = page.getByRole('button', { name: 'Confirmar reasignación', exact: true });
  await expect(save).toBeDisabled();
  await expect(page.getByRole('button', { name: /^Dependencia destino:/ })).toBeVisible();
  const assign = page.getByRole('button', { name: /^Asignar a:/ });
  await expect(assign).toBeEnabled();
  await assign.click();
  const queue = page.getByRole('button', { name: 'Cola de la dependencia', exact: true });
  await expect(queue).toBeVisible();
  await queue.click();
  await expect(save).toBeEnabled();
});
