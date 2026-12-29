const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const out = path.resolve(__dirname, '../../../documentation/evidencia-acciones');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  for (const width of [390, 1440]) for (const version of ['antes', 'despues']) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const base = version === 'antes' ? 'http://127.0.0.1:8084' : 'http://127.0.0.1:8085';
    for (const [screen, slug] of [['Bandeja','solicitante'], ['Técnico','tecnico'], ['Administrador','admin']]) {
      await page.goto(base + '/?screen=' + encodeURIComponent(screen), { waitUntil: 'networkidle' });
      await page.getByText('Intermitencia en el acceso a la red corporativa').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.screenshot({ path: path.join(out, `${version}-${slug}-${width}.png`) });
      if (version === 'despues' && screen !== 'Bandeja') {
        await page.getByRole('button', { name: 'Seleccionar tickets' }).click();
        await page.getByRole('button', { name: 'Seleccionar visibles' }).click();
        await page.getByRole('button', { name: 'Quitar visibles' }).waitFor();
        if (screen === 'Administrador') {
          await page.waitForTimeout(250);
          await page.screenshot({ path: path.join(out, `despues-seleccion-${width}.png`) });
        }
        assert.ok(await page.getByRole('checkbox').count() > 0);
        await page.getByRole('button', { name: 'Quitar visibles' }).click();
        await page.getByRole('button', { name: 'Cancelar selección' }).click();
      }
      if (version === 'despues' && screen === 'Administrador') {
        for (const format of ['CSV', 'PNG', 'PDF']) {
          await page.getByRole('button', { name: 'Exportar', exact: true }).click();
          await page.getByText('Exportar tickets', { exact: true }).waitFor();
          if (format === 'CSV') {
            await page.waitForTimeout(400);
            await page.screenshot({ path: path.join(out, `despues-exportar-${width}.png`) });
          }
          await page.getByRole('button', { name: 'Exportar ' + format, exact: true }).click();
          await page.getByText(new RegExp(format + ' listo')).waitFor();
          await page.reload({ waitUntil: 'networkidle' });
        }
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log('OK', version, width);
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
