// Acompanhamento (funil) e contas conectadas
const { test, expect } = require('@playwright/test');
const { gotoApp, goToTab, seedProfile, acceptDialogs } = require('./fixtures');

test.beforeEach(async ({ page }) => {
  acceptDialogs(page);
  await seedProfile(page);
  await gotoApp(page);
});

test('candidatura assistida marca como Candidatado e o funil muda o status', async ({ page }) => {
  await goToTab(page, 'vagas');
  await page.selectOption('#qSource', 'sample');
  await page.click('#searchBtn');
  await page.evaluate(() => { window._captchaBypass = true; });
  await page.locator('#jobsList .job button', { hasText: 'Candidatar-se (assistido)' }).first().click();
  await goToTab(page, 'acompanhamento');
  await expect(page.locator('#trackingList')).toContainText('Candidatado');
  await page.locator('#trackingList select').first().selectOption('Entrevista');
  await expect(page.locator('#trackingList')).toContainText('Entrevista');
  // Filtro por status:
  await page.selectOption('#trackFilter', 'Entrevista');
  await expect(page.locator('#trackingList .job')).toHaveCount(1);
  await page.selectOption('#trackFilter', 'Oferta');
  await expect(page.locator('#trackingList')).toContainText('Nenhuma candidatura');
});

test('aba de contas lista LinkedIn, Gupy, Glassdoor, Indeed, InfoJobs e Catho', async ({ page }) => {
  await goToTab(page, 'contas');
  const list = page.locator('#accountsList');
  for (const name of ['LinkedIn', 'Gupy', 'Glassdoor', 'Indeed', 'InfoJobs', 'Catho']) {
    await expect(list).toContainText(name);
  }
  await expect(list).toContainText('Não conectado');
});

test('backup exporta JSON com perfil, vagas e currículos', async ({ page }) => {
  const downloadPromise = page.waitForEvent('download');
  await page.click('#exportDataBtn');
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('empregamatch-backup.json');
  const path = await download.path();
  const fs = require('fs');
  const data = JSON.parse(fs.readFileSync(path, 'utf8'));
  expect(data.profile.name).toContain('Ana Teste');
});
