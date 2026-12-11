// Busca de vagas e currículo sob medida (com nota ATS)
const { test, expect } = require('@playwright/test');
const { gotoApp, goToTab, seedProfile, acceptDialogs } = require('./fixtures');

test.beforeEach(async ({ page }) => {
  acceptDialogs(page);
  await seedProfile(page);
  await gotoApp(page);
});

test('busca offline (só exemplos) lista as vagas de exemplo', async ({ page }) => {
  await goToTab(page, 'vagas');
  await page.selectOption('#qSource', 'sample');
  await page.fill('#qTitle', 'Desenvolvedor');
  await page.click('#searchBtn');
  await expect(page.locator('#searchStatus')).toContainText('vagas encontradas');
  await expect(page.locator('#jobsList .job').first()).toBeVisible();
  await expect(page.locator('#jobsList')).toContainText('Full-Stack');
});

test('colar uma vaga manualmente adiciona à lista', async ({ page }) => {
  await goToTab(page, 'vagas');
  await page.fill('#mTitle', 'Desenvolvedora React Sênior');
  await page.fill('#mCompany', 'Empresa Teste');
  await page.fill('#mDesc', 'React, TypeScript, Node.js, AWS, Docker, testes com Jest.');
  await page.click('#addManualBtn');
  await expect(page.locator('#jobsList')).toContainText('Desenvolvedora React Sênior');
});

test('gerar currículo sob medida mostra nota ATS, resumo e carta', async ({ page }) => {
  await goToTab(page, 'vagas');
  await page.selectOption('#qSource', 'sample');
  await page.click('#searchBtn');
  await page.locator('#jobsList .job button', { hasText: 'Gerar currículo sob medida' }).first().click();
  await expect(page.locator('#tailoredCount')).toHaveText('1');
  await expect(page.locator('#previewTitle')).toContainText('Currículo sob medida');
  // Regressão da v5.3: o "Fechar" da prévia é .btn.ghost (texto branco, certo
  // no topo escuro) dentro de um cartão branco — o texto sumia no fundo.
  await expect(page.locator('#closePreview')).toHaveCSS('color', 'rgb(15, 23, 42)');
  await expect(page.locator('#previewMeta')).toContainText('Nota ATS');
  await expect(page.locator('#previewBody')).toContainText('Ana Teste');
  await expect(page.locator('#coverLetter')).not.toBeEmpty();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_tailored')));
  expect(stored).toHaveLength(1);
  expect(stored[0].score).toBeGreaterThanOrEqual(0);
  expect(stored[0].score).toBeLessThanOrEqual(100);
});

test('sem perfil salvo, gerar currículo pede para completar o perfil', async ({ browser }) => {
  // Página nova, sem o perfil semeado pelo beforeEach (addInitScript voltaria
  // a semear o perfil a cada reload na mesma página, então usa outro contexto).
  const context = await browser.newContext();
  const fresh = await context.newPage();
  acceptDialogs(fresh);
  await gotoApp(fresh);
  await goToTab(fresh, 'vagas');
  await fresh.locator('#jobsList .job button', { hasText: 'Gerar currículo sob medida' }).first().click();
  await expect(fresh.locator('#tab-perfil')).toBeVisible();
  await context.close();
});

test('Central reflete perfil, vagas e currículos gerados', async ({ page }) => {
  await goToTab(page, 'vagas');
  await page.selectOption('#qSource', 'sample');
  await page.click('#searchBtn');
  await page.locator('#jobsList .job button', { hasText: 'Gerar currículo sob medida' }).first().click();
  await goToTab(page, 'central');
  await expect(page.locator('#centralStats')).toContainText('Ana Teste');
  await expect(page.locator('#centralStats')).toContainText('1 currículos sob medida');
});
