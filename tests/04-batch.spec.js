// Modo lote assistido: 1 currículo por vaga, nunca um genérico para todas.
const { test, expect } = require('@playwright/test');
const { gotoApp, goToTab, seedProfile, acceptDialogs } = require('./fixtures');

test.beforeEach(async ({ page }) => {
  acceptDialogs(page);
  await seedProfile(page);
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await page.selectOption('#qSource', 'sample');
  await page.click('#searchBtn');
  await expect(page.locator('#jobsList .job')).toHaveCount(4);
});

test('selecionar 2 vagas habilita o lote e gera 2 currículos diferentes', async ({ page }) => {
  const checkboxes = page.locator('#jobsList .job .batch-select input[type="checkbox"]');
  await checkboxes.nth(0).check();
  await checkboxes.nth(1).check();
  await expect(page.locator('#batchCount')).toHaveText('2');
  await expect(page.locator('#generateBatchBtn')).toBeEnabled();
  await page.click('#generateBatchBtn');
  await expect(page.locator('#batchStatus')).toContainText('2 currículo(s) gerado(s)');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_tailored')));
  expect(stored).toHaveLength(2);
  const jobIds = stored.map((t) => t.jobId);
  expect(new Set(jobIds).size).toBe(2); // currículos de vagas diferentes
  expect(stored[0].summary).not.toBe(stored[1].summary); // resumos diferentes
  expect(stored[0].jobTitle).not.toBe(stored[1].jobTitle);
});

test('selecionar todas marca as 4 vagas e limpar seleção zera o contador', async ({ page }) => {
  await page.click('#selectAllBatchBtn');
  await expect(page.locator('#batchCount')).toHaveText('4');
  await page.click('#clearBatchBtn');
  await expect(page.locator('#batchCount')).toHaveText('0');
  await expect(page.locator('#generateBatchBtn')).toBeDisabled();
});

test('candidatura em lote marca as vagas como Candidatado no acompanhamento', async ({ page }) => {
  const checkboxes = page.locator('#jobsList .job .batch-select input[type="checkbox"]');
  await checkboxes.nth(0).check();
  await page.evaluate(() => { window._captchaBypass = true; });
  await page.click('#applyBatchBtn');
  // O lote abre a vaga original em nova aba e mostra o alert final.
  await expect(page.locator('#batchStatus')).toContainText('Lote concluído');
  const apps = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_apps')));
  expect(apps.some((a) => a.status === 'Candidatado')).toBeTruthy();
});
