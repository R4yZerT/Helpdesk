// H16 — admin usuarios: lista, exportación y ámbito de configuración.
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { credenciales, loginComo } from './helpers';

const C = credenciales('E2E_ADMIN');
test.skip(!C, 'Requiere E2E_ADMIN_USER / E2E_ADMIN_PASS');

test('admin lista usuarios y descarga CSV de tickets de su dependencia', async ({ page }) => {
  await loginComo(page, C!.user, C!.pass);
  await page.getByText('USUARIOS').click();
  await expect(page.getByText('Usuarios').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel('Exportar CSV usuarios')).toBeVisible();

  await page.getByText('MESAS', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tickets de la dependencia', exact: true })).toBeVisible({ timeout: 20_000 });
  const busqueda = page.getByRole('textbox', { name: 'Buscar solicitudes' });
  await expect(busqueda).toBeVisible();
  const dimensionesBusqueda = await busqueda.boundingBox();
  expect(dimensionesBusqueda?.height).toBeLessThan(80);
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  const exportarCsv = page.getByRole('button', { name: 'Exportar CSV', exact: true });
  await expect(exportarCsv).toBeVisible();
  const descarga = page.waitForEvent('download', { timeout: 10_000 }).catch(() => null);
  await exportarCsv.click();
  await expect(page.getByText(/CSV listo|CSV generado|Error al exportar CSV/)).toBeVisible({ timeout: 20_000 });
  const errorExportacion = page.getByText('Error al exportar CSV', { exact: true });
  if (await errorExportacion.isVisible()) {
    const mensaje = await errorExportacion.locator('xpath=../..').innerText();
    throw new Error(`Falló la exportación: ${mensaje}`);
  }
  const archivo = await descarga;
  if (!archivo) throw new Error('El botón no inició la descarga del CSV.');
  expect(archivo.suggestedFilename()).toMatch(/^admin-mesa-tickets-\d{4}-\d{2}-\d{2}\.csv$/);
  const ruta = await archivo.path();
  expect(ruta).not.toBeNull();
  const contenido = await readFile(ruta!, 'utf8');
  const encabezado = contenido.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0];
  expect(encabezado).toBe('"numero","asunto","estado","prioridad","tecnico"');
});

test('RF-30/32 consulta dependencias y nunca usa TIC por defecto', async ({ page }) => {
  await loginComo(page, C!.user, C!.pass);
  await page.getByText('DEPENDENCIAS', { exact: true }).click();
  await expect(page.getByText(/Consulta de dependencias.*Solo lectura/)).toBeVisible();
  await page.getByLabel('Buscar mesas').fill('TIC');
  await expect(page.getByText('TIC', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Crear mesa')).toHaveCount(0);
  await expect(page.getByText('EDITAR', { exact: true })).toHaveCount(0);
  const catalogReads: string[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname.endsWith('/rest/v1/ticket_categories') && url.searchParams.get('select')?.includes('orden')) {
      catalogReads.push(request.method());
    }
  });
  await page.getByText('CATEGORÍAS', { exact: true }).click();
  if (process.env.E2E_LOCAL_SUPABASE === '1') {
    await page.getByText('+ Nueva categoría', { exact: true }).click();
    expect(catalogReads).toContain('GET');
    await expect(page.getByText('General', { exact: true }).last()).toBeVisible();
    const endpoint = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL!);
    expect(['127.0.0.1', 'localhost']).toContain(endpoint.hostname);
    await page.getByPlaceholder('Ej. Redes y conectividad').fill('Prueba local ' + Date.now());
    const creation = page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('/rest/v1/ticket_categories'));
    await page.getByText('Crear', { exact: true }).click();
    const response = await creation;
    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect((Array.isArray(data) ? data[0] : data).dominio).toBe('general');
  } else if (process.env.E2E_UNMAPPED_ADMIN === '1') {
    await expect(page.getByText(/Tu dependencia no tiene un catálogo activo/)).toBeVisible();
    await expect(page.getByText('+ Nueva categoría')).toHaveCount(0);
    // El navegador conserva la pantalla de Dependencias oculta en la pila.
    await expect(page.getByRole('button', { name: /^(CSV|PNG|PDF)$/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
    expect(catalogReads).toEqual([]);
  }
});

test('RF-29 el administrador general conserva gestión de dependencias y categorías', async ({ page }) => {
  const general = credenciales('E2E_GENERAL');
  test.skip(!general, 'Requiere administrador general de pruebas');
  await loginComo(page, general!.user, general!.pass);
  await page.getByText('DEPENDENCIAS', { exact: true }).click();
  await expect(page.getByLabel('Crear mesa')).toBeVisible();
  await page.getByText('CATEGORÍAS', { exact: true }).click();
  await page.getByText('+ Nueva categoría', { exact: true }).click();
  await expect(page.getByPlaceholder('Ej. Redes y conectividad')).toBeVisible();
});
