// Upload de PDF do currículo: pdf.js lê o texto e o autofill preenche o perfil.
const { test, expect } = require('@playwright/test');
const { gotoApp, goToTab } = require('./fixtures');
const path = require('path');

test('enviar o PDF do currículo preenche nome, e-mail e telefone', async ({ page }) => {
  test.setTimeout(60 * 1000);
  await gotoApp(page);
  // pdf.js vem do CDN; se não carregar, o teste não consegue rodar.
  await page.waitForFunction(() => window.pdfjsLib, null, { timeout: 15 * 1000 });
  await goToTab(page, 'perfil');
  await page.setInputFiles('#pdfInput', path.join(__dirname, 'fixtures/curriculo-teste.pdf'));
  await expect(page.locator('#pdfStatus')).toContainText('PDF lido', { timeout: 15 * 1000 });
  await expect(page.locator('#fName')).toHaveValue('Ana Teste', { timeout: 10 * 1000 });
  await expect(page.locator('#fEmail')).toHaveValue('ana.teste@email.com');
  await expect(page.locator('#fPhone')).toHaveValue('(11) 99999-9999');
  await expect(page.locator('#autofillStatus')).toContainText('Preenchimento automático');
});

test('PDF inválido mostra erro amigável e não quebra o app', async ({ page }) => {
  await gotoApp(page);
  await page.waitForFunction(() => window.pdfjsLib, null, { timeout: 15 * 1000 });
  await goToTab(page, 'perfil');
  const bad = path.join(__dirname, 'fixtures.js');
  await page.setInputFiles('#pdfInput', bad);
  await expect(page.locator('#pdfStatus')).toContainText('Não consegui ler este PDF');
  await expect(page.locator('#fName')).toBeVisible();
});
