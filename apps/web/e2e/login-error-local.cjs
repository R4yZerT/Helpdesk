const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  for (const version of ['antes', 'despues']) for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    let attempts = 0;
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname === '127.0.0.1') return route.continue();
      if (url.pathname === '/auth/v1/token') {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': '*', 'access-control-allow-headers': '*' } });
        attempts++;
        return route.fulfill({ status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'x-supabase-api-version': '2024-01-01' }, body: JSON.stringify({ code: 'invalid_credentials', message: 'Invalid login credentials', msg: 'Invalid login credentials' }) });
      }
      return route.abort();
    });
    await page.goto(version === 'antes' ? 'http://127.0.0.1:8088' : 'http://127.0.0.1:8086', { waitUntil: 'networkidle' });
    await page.getByLabel('Cédula o correo').fill('demo@example.com');
    await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    const error = page.getByText('El usuario o la contraseña son incorrectos.');
    await error.waitFor();
    assert.equal(await error.count(), 1);
    assert.equal(await page.getByText('Invalid login credentials').count(), version === 'antes' ? 1 : 0);
    assert.equal(attempts, 1);
    await page.screenshot({ path: path.resolve(__dirname, '../../../documentation/evidencia-filtros/' + version + '-acceso-real-local-' + width + '.png') });
    await page.close();
    console.log('Acceso compilado, red simulada', version, width, 'OK');
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
