const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  let passed = 0;
  for (const width of [390, 1440]) {
    for (const role of ['Solicitante', 'Técnico']) {
      const context = await browser.newContext({ viewport: { width, height: 844 } });
      const page = await context.newPage();
      await page.goto('http://127.0.0.1:8083');
      await page.getByRole('button', { name: role, exact: true }).click();
      await page.getByText('Actividad del ticket', { exact: true }).waitFor();
      assert.equal(await page.getByTestId('ticket-detail-dependency').count(), 1);
      assert.equal(await page.getByTestId('ticket-detail-sla').count(), 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.getByLabel('Mensaje del comentario').fill('Comentario sintético de verificación');
      await page.getByRole('button', { name: 'Enviar comentario' }).click();
      await page.getByText('Comentario sintético de verificación').waitFor();
      await page.getByRole('tab', { name: /Historial/ }).click();
      await page.getByText('Historial del ticket', { exact: true }).waitFor();
      await page.getByText('Ticket creado').waitFor();
      await page.getByRole('tab', { name: /Adjuntos/ }).click();
      const popupPromise = context.waitForEvent('page', { timeout: 5000 });
      await page.getByRole('button', { name: /Abrir diagnostico-red.pdf/ }).click();
      const popup = await popupPromise;
      await popup.waitForLoadState();
      assert.match(popup.url(), /review-attachment.pdf/);
      await popup.close();
      if (role === 'Técnico') {
        await page.getByRole('button', { name: 'Cambiar estado' }).click();
        await page.getByRole('button', { name: /^Acción:/ }).click();
        await page.getByRole('button', { name: 'Marcar como solucionado', exact: true }).click();
        await page.getByLabel('Solución aplicada').fill('Se restableció la conexión.');
        await page.getByRole('button', { name: 'Guardar cambio' }).click();
        await page.getByText('Solucionado', { exact: true }).first().waitFor();
        await page.getByRole('button', { name: 'Reasignar ticket' }).click();
        await page.getByRole('button', { name: /^Asignar a:/ }).click();
        await page.getByRole('button', { name: 'Cola de la dependencia' }).click();
        await page.getByRole('button', { name: 'Confirmar reasignación' }).click();
      } else {
        assert.equal(await page.getByRole('button', { name: 'Cambiar estado' }).count(), 0);
      }
      console.log('OK', role, width);
      passed++;
      await context.close();
    }
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    await page.goto('http://127.0.0.1:8083/?estado=solucionado');
    await page.getByRole('button', { name: 'Confirmar cierre' }).click();
    await page.getByText('Cerrado', { exact: true }).first().waitFor();
    await page.goto('http://127.0.0.1:8083/?estado=cerrado');
    await page.getByRole('button', { name: 'Reabrir ticket' }).click();
    await page.getByText('Devuelto', { exact: true }).first().waitFor();
    await page.goto('http://127.0.0.1:8083/?estado=abierto');
    await page.getByRole('button', { name: 'Editar solicitud' }).click();
    await page.getByLabel('Asunto').fill('Intermitencia de red actualizada');
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await page.getByText('Intermitencia de red actualizada', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Cancelar solicitud' }).click();
    await page.getByText('¿Seguro que quieres cerrar esta solicitud?').waitFor();
    await page.getByText('Sí, cerrar', { exact: true }).click();
    await page.getByText('Cerrado', { exact: true }).first().waitFor();
    console.log('OK cierre, reapertura, edición y cancelación', width);
    passed++;
    await page.close();
  }
  console.log(`${passed} escenarios aprobados`);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
