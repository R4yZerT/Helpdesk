const { chromium } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
const out = path.resolve(__dirname, '../../../documentation/evidencia-usuario');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  for (const width of [390, 1440]) {
    for (const version of ['antes', 'despues']) {
      const base = version === 'antes' ? 'http://127.0.0.1:8084' : 'http://127.0.0.1:8085';
      const page = await browser.newPage({ viewport: { width, height: 844 } });
      page.on('pageerror', e => console.error('Página:', e.message));
      const shot = name => page.screenshot({ path: path.join(out, `${version}-${name}-${width}.png`) });
      await page.goto(base, { waitUntil: 'networkidle' });
      await page.getByLabel('Cédula o correo').waitFor();
      await shot('acceso');
      await page.getByLabel('Cédula o correo').fill('maria@example.com');
      await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta');
      await page.getByRole('button', { name: 'Ingresar' }).click();
      await page.waitForTimeout(400);
      await shot('error-acceso');
      if (version === 'despues') await page.getByText('El usuario o la contraseña son incorrectos.').waitFor();
      await page.goto(base + '/?screen=Perfil', { waitUntil: 'networkidle' });
      await page.getByText('Mi perfil', { exact: true }).waitFor();
      await shot('perfil');
      if (version === 'despues') {
        await page.getByRole('button', { name: 'Editar datos personales' }).click();
        await shot('editar-perfil');
        await page.getByLabel('Nombre completo', { exact: true }).fill('María Torres Actualizada');
        await page.getByRole('button', { name: 'Guardar cambios' }).click();
        await page.getByText('Confirmar cambios de perfil').waitFor();
        await page.getByRole('button', { name: 'Guardar cambios' }).last().click();
        await page.getByText('Perfil actualizado').waitFor();
      }
      await page.goto(base + '/?screen=Bandeja', { waitUntil: 'networkidle' });
      await page.getByText('Intermitencia en el acceso a la red corporativa').waitFor();
      await shot('bandeja');
      if (version === 'despues') {
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        await page.getByLabel('Buscar solicitudes').fill('impresora');
        await page.getByText('Conexión de impresora compartida').waitFor();
        if (width < 1024) await page.getByRole('button', { name: 'Filtros' }).click();
        await shot('filtros');
        await page.getByRole('button', { name: /^Dependencia:/ }).click();
        await page.getByRole('button', { name: 'Tecnología y soporte' }).click();
        await page.getByRole('button', { name: /Limpiar filtros/ }).click();
        await page.getByLabel('Limpiar búsqueda').click();
        await page.getByRole('button', { name: /^Categoría:/ }).click();
        await page.getByRole('button', { name: 'Acceso a oficinas' }).click();
        await page.getByText('Solicitud de acceso a la oficina').waitFor();
      }
      console.log('OK', version, width);
      await page.close();
    }
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
