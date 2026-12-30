// H16 — helpers E2E. Credenciales por rol vía env (skip sin ellas):
// E2E_TEST_USER/PASS (empleado), E2E_TECNICO_USER/PASS (técnico),
// E2E_JEFE_USER/PASS (jefe), E2E_ADMIN_USER/PASS (administrador).
import { expect, type Page } from '@playwright/test';

export function credenciales(prefijo: string): { user: string; pass: string } | null {
  const user = process.env[`${prefijo}_USER`] ?? '';
  const pass = process.env[`${prefijo}_PASS`] ?? '';
  return user && pass ? { user, pass } : null;
}

export async function loginComo(page: Page, user: string, pass: string): Promise<void> {
  await page.goto('/');
  await page.getByLabel('Cédula o correo').fill(user);
  await page.getByLabel('Contraseña', { exact: true }).fill(pass);
  await page.getByLabel('Ingresar').click();
  const errorAutenticacion = page.getByRole('alert');
  await Promise.race([
    page.getByLabel('Ingresar').waitFor({ state: 'hidden', timeout: 30_000 }),
    errorAutenticacion.waitFor({ state: 'visible', timeout: 30_000 }),
  ]);
  if (await page.getByLabel('Ingresar').isVisible() && await errorAutenticacion.isVisible()) {
    throw new Error(`No se pudo iniciar sesión: ${await errorAutenticacion.innerText()}`);
  }
  const cerrarOnboarding = page.getByRole('button', { name: 'Omitir guía' });
  const onboardingPendiente = await page.evaluate(
    () => localStorage.getItem('onboarding.v1.visto') !== '1',
  );
  if (onboardingPendiente) {
    await cerrarOnboarding.waitFor({ state: 'visible', timeout: 30_000 });
    await cerrarOnboarding.click();
  }
}

// Abre el primer ticket de la bandeja; retorna false si no hay ninguno.
export async function abrirPrimerTicket(page: Page): Promise<boolean> {
  const inbox = page.getByTestId('technician-inbox');
  const empty = inbox.getByText('Sin tickets asignados', { exact: true });
  const first = inbox.getByTestId('ticket-inbox-row').first();
  await expect(first.or(empty)).toBeVisible({ timeout: 20_000 });
  if (await empty.isVisible()) return false;
  await first.click();
  await expect(page.getByTestId('technician-detail-layout')).toBeVisible({ timeout: 20_000 });
  return true;
}
