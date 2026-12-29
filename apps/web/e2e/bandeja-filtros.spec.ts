import { test, expect } from '@playwright/test';
import { credenciales, loginComo } from './helpers';

const technician = credenciales('E2E_TECNICO');
test.skip(!technician, 'Requiere una cuenta de técnico de prueba');

for (const width of [390, 1440]) {
  test(`la bandeja mantiene la búsqueda y los filtros a ${width} px`, async ({ page }) => {
    if (!technician) throw new Error('Faltan las credenciales del técnico');
    await page.setViewportSize({ width, height: 844 });
    await loginComo(page, technician.user, technician.pass);

    const inbox = page.getByTestId('technician-inbox');
    const options = inbox.getByTestId('ticket-inbox-options');
    const search = inbox.getByLabel('Buscar solicitudes');
    await expect(inbox.getByTestId('ticket-inbox-total')).toBeVisible();
    await expect(options).toHaveCount(width === 390 ? 0 : 1);
    await search.fill('zzz-inexistente-123');
    await expect(inbox.getByText('Sin resultados', { exact: true })).toBeVisible();
    await expect(search).toBeFocused();
    await expect(inbox.getByTestId('ticket-inbox-total')).toHaveText('0 tickets');

    if (width === 390) await inbox.getByRole('button', { name: 'Filtros', exact: true }).click();
    await options.getByRole('button', { name: /^Estado:/ }).click();
    await page.getByRole('button', { name: 'Cerrado', exact: true }).click();
    await inbox.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();
    await expect(search).toHaveValue('zzz-inexistente-123');
    await inbox.getByRole('button', { name: 'Limpiar búsqueda', exact: true }).click();
    await expect(search).toHaveValue('');
    await expect(inbox.getByTestId('ticket-inbox-total')).toBeVisible();
  });
}
