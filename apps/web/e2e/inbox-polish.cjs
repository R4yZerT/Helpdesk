const { chromium } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
const out = path.resolve(__dirname, '../../../documentation/evidencia-filtros');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  for (const width of [390, 1440]) {
    for (const version of ['antes', 'despues']) {
      const base = version === 'antes' ? 'http://127.0.0.1:8084' : 'http://127.0.0.1:8085';
      const page = await browser.newPage({ viewport: { width, height: 900 }, timezoneId: 'America/Bogota' });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const shot = name => page.screenshot({ path: path.join(out, `${version}-${name}-${width}.png`), fullPage: true });
      await page.goto(base, { waitUntil: 'networkidle' });
      await page.getByLabel('Cédula o correo').fill('demo@example.com');
      await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta');
      await page.getByRole('button', { name: 'Ingresar' }).click();
      await page.getByText('El usuario o la contraseña son incorrectos.').waitFor();
      if (version === 'despues') assert.equal(await page.getByText('El usuario o la contraseña son incorrectos.').count(), 1);
      await shot('acceso-error');
      for (const [screen, name] of [['Bandeja','solicitante'], ['Técnico','tecnico'], ['Administrador','admin']]) {
        await page.goto(base + '/?screen=' + encodeURIComponent(screen), { waitUntil: 'networkidle' });
        await page.getByText('Intermitencia en el acceso a la red corporativa').waitFor();
        await shot(name);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name + ' overflow');
        if (version === 'despues') {
          if (width < 1024) await page.getByRole('button', { name: /^Filtros/ }).click();
          await page.getByLabel('Desde: Seleccionar fecha').click();
          await page.getByRole('button', { name: 'Elegir año' }).click();
          await page.getByRole('button', { name: '2024', exact: true }).click();
          await page.getByRole('button', { name: 'febrero', exact: true }).click();
          await page.getByRole('button', { name: '1 de febrero de 2024', exact: true }).click();
          await page.getByLabel('Desde: 01/02/2024').waitFor();
          await page.getByLabel('Hasta: Seleccionar fecha').click();
          await page.getByRole('button', { name: '1 de febrero de 2024', exact: true }).last().click();
          await page.getByText('Actualización de equipo de trabajo').waitFor();
          assert.equal(await page.getByText('Intermitencia en el acceso a la red corporativa').count(), 0);
          await page.getByRole('button', { name: /Limpiar filtros/ }).click();
          await page.getByText('Intermitencia en el acceso a la red corporativa').waitFor();
          if (screen === 'Técnico') {
            await page.getByRole('button', { name: 'Selección en lote' }).click();
            await page.getByRole('checkbox').first().click();
            await page.getByRole('button', { name: 'Cancelar selección' }).click();
          }
          if (screen === 'Administrador') {
            await page.getByRole('button', { name: 'Selección en lote' }).click();
            await page.getByRole('checkbox').first().click();
            await page.getByRole('button', { name: 'Cancelar selección' }).click();
          }
          await page.getByText('Intermitencia en el acceso a la red corporativa').click();
          await page.getByText('Actividad del ticket', { exact: true }).waitFor();
          await page.getByRole('tab', { name: /Historial/ }).click();
          await page.getByText('Historial del ticket', { exact: true }).waitFor();
          await page.getByRole('tab', { name: /Adjuntos/ }).click();
          const popupPromise = page.context().waitForEvent('page', { timeout: 5000 });
          await page.getByRole('button', { name: /Abrir diagnostico-red.pdf/ }).click();
          const popup = await popupPromise;
          await popup.waitForLoadState();
          assert.match(popup.url(), /review-attachment.pdf/);
          await popup.close();
          if (screen !== 'Administrador') {
            await page.getByRole('tab', { name: /Conversación/ }).click();
            await page.getByLabel('Mensaje del comentario').fill('Seguimiento sintético');
            await page.getByRole('button', { name: 'Enviar comentario' }).click();
            await page.getByText('Seguimiento sintético').waitFor();
          }
        }
      }
      if (version === 'despues') {
        await page.goto(base + '/?screen=Calendario', { waitUntil: 'networkidle' });
        await page.getByLabel('Fecha de creación: Seleccionar fecha').click();
        await page.getByRole('button', { name: 'Elegir año' }).click();
        await shot('calendario-anios');
        await page.getByRole('button', { name: '2024', exact: true }).click();
        await page.getByRole('button', { name: 'enero', exact: true }).click();
        await page.getByRole('button', { name: '15 de enero de 2024', exact: true }).click();
        await page.getByLabel('Fecha de creación: 15/01/2024').waitFor();
      }
      assert.deepEqual(errors, []);
      console.log('OK', version, width);
      await page.close();
    }
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
