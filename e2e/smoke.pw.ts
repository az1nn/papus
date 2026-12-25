import { test, expect } from '@playwright/test';

test('HTML example opens, finds text, renders OpenUI and persists locally', async ({ page }) => {
  const external: string[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && !['127.0.0.1', 'localhost'].includes(url.hostname)) external.push(url.href);
  });
  await page.goto('/');
  await page.getByRole('button', { name: /Explorar documento de exemplo/ }).click();
  await expect(page.locator('iframe.document-frame')).toBeVisible();
  await expect(page.locator('.reader-metric')).toHaveCount(3);
  await page.getByRole('textbox', { name: 'Pesquisar no documento' }).fill('Logs');
  await expect(page.locator('.search-result-panel')).toContainText('ocorrência(s)');
  await page.reload();
  await expect(page.locator('.sidebar-body')).toContainText('Guia de Observabilidade.html');
  await page.locator('.file-select').first().click();
  await expect(page.locator('iframe.document-frame')).toBeVisible();
  expect(external).toEqual([]);
});

test('unsafe OpenUI component is blocked before rendering', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Explorar documento de exemplo/ }).click();
  await page.getByRole('button', { name: /Importar OpenUI Lang/ }).click();
  await page.locator('#lang-input').fill('root = Stack([img])\nimg = Image("https://example.com/tracker.png")');
  await page.getByRole('button', { name: 'Renderizar interface' }).click();
  await expect(page.getByRole('alert')).toContainText('Componente não permitido: Image');
});

test('PWA keeps main shell available without network after installation', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) throw new Error('Service worker unsupported');
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Universal', { exact: false }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Explorar documento de exemplo/ })).toBeVisible();
});

test('PDF reader extracts and renders a local PDF with the upgraded worker', async ({ page }) => {
  const stream = 'BT /F1 18 Tf 20 100 Td (Papus PDF regression) Tj ET\n0 0 0 rg 20 20 50 30 re f\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 150] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + Buffer.byteLength(stream) + ' >>\nstream\n' + stream + 'endstream'
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
  }
  const xref = Buffer.byteLength(pdf);
  pdf += 'xref\n0 6\n0000000000 65535 f \n' +
    offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('') +
    'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'local-regression.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf)
  });
  await expect(page.locator('.page-counter')).toHaveText('1 / 1');
  // Canvas has an accessible label, but no implicit img role in all engines.
  const rendered = page.locator('canvas[aria-label="Página 1 do PDF"]');
  await expect(rendered).toBeVisible();
  await expect.poll(() => rendered.evaluate(element => {
    const c = element as HTMLCanvasElement;
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 255 && data[i] < 32 && data[i + 1] < 32 && data[i + 2] < 32) return true;
    }
    return false;
  })).toBe(true);
  await page.getByRole('textbox', { name: 'Pesquisar no documento' }).fill('Papus PDF regression');
  await expect(page.locator('.search-result-panel')).toContainText('1 ocorrência(s)');
  await page.getByRole('button', { name: 'Aumentar zoom' }).click();
  await expect(rendered).toBeVisible();
  await expect(page.locator('.pdf-viewer .error')).toHaveCount(0);
});
