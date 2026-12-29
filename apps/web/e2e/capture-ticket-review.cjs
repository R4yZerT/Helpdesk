const { chromium } = require('playwright');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  for (const width of [390, 1440]) {
    for (const role of ['Solicitante', 'Técnico']) {
      const page = await browser.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: 1 });
      page.on('pageerror', e => console.error(e.message));
      await page.goto('http://127.0.0.1:8083', { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: role, exact: true }).click();
      await page.getByText('Intermitencia en el acceso a la red corporativa').waitFor();
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.resolve(__dirname, '../../../documentation/evidencia-detalle', process.argv[2] + '-' + (role === 'Técnico' ? 'tecnico' : 'solicitante') + '-' + width + '.png') });
      if (process.argv[2] === 'despues') {
        const base = path.resolve(__dirname, '../../../documentation/evidencia-detalle', role === 'Técnico' ? 'tecnico' : 'solicitante');
        await page.getByText('Actividad del ticket', { exact: true }).scrollIntoViewIfNeeded();
        await page.screenshot({ path: base + '-actividad-' + width + '.png' });
        if (role === 'Técnico') {
          await page.getByRole('tab', { name: /Adjuntos/ }).click();
          await page.screenshot({ path: base + '-adjuntos-' + width + '.png' });
          await page.getByRole('tab', { name: /Historial/ }).click();
          await page.screenshot({ path: base + '-historial-' + width + '.png' });
        }
      }
      await page.close();
    }
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
