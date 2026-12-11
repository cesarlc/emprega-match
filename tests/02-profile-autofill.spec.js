// Perfil e preenchimento automático (autofill.js)
const { test, expect } = require('@playwright/test');
const { gotoApp, goToTab, SAMPLE_PROFILE, LINKEDIN_TEXT } = require('./fixtures');

test('parser extrai todos os campos do texto do LinkedIn/PDF', async ({ page }) => {
  await gotoApp(page);
  const { filled, missing } = await page.evaluate((text) => parseProfileText(text), LINKEDIN_TEXT);
  expect(filled.name).toBe('Ana Teste');
  expect(filled.email).toBe('ana.teste@email.com');
  expect(filled.phone).toBe('(11) 99999-9999');
  expect(filled.location).toBe('São Paulo - SP');
  expect(filled.title).toContain('Desenvolvedora Full-Stack');
  expect(filled.summary).toContain('APIs REST');
  expect(filled.experience.length).toBeGreaterThanOrEqual(2);
  expect(filled.skills.map((s) => s.toLowerCase())).toContain('react');
  expect(filled.education).toContain('Ciência da Computação');
  expect(filled.linkedin).toContain('linkedin.com/in/ana-teste');
  expect(missing).not.toContain('name');
  expect(missing).not.toContain('email');
});

test('colar o texto e clicar em Preencher automaticamente preenche e salva o perfil', async ({ page }) => {
  await gotoApp(page);
  await goToTab(page, 'perfil');
  await page.fill('#resumeText', LINKEDIN_TEXT);
  await page.click('#autoFillTextBtn');
  await expect(page.locator('#fName')).toHaveValue('Ana Teste');
  await expect(page.locator('#fEmail')).toHaveValue('ana.teste@email.com');
  await expect(page.locator('#fPhone')).toHaveValue('(11) 99999-9999');
  await expect(page.locator('#fLocation')).toHaveValue('São Paulo - SP');
  await expect(page.locator('#autofillStatus')).toContainText('Preenchimento automático');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_profile')));
  expect(saved.name).toBe('Ana Teste');
  expect(saved.skills.join(' ')).toContain('React');
});

test('salvar perfil pelo formulário persiste no localStorage', async ({ page }) => {
  await gotoApp(page);
  await goToTab(page, 'perfil');
  await page.fill('#fName', SAMPLE_PROFILE.name);
  await page.fill('#fEmail', SAMPLE_PROFILE.email);
  await page.fill('#fTitle', SAMPLE_PROFILE.title);
  await page.fill('#fSkills', SAMPLE_PROFILE.skills.join(', '));
  await page.click('#saveProfileBtn');
  await expect(page.locator('#profileStatus')).toContainText('Perfil salvo');
  await page.reload();
  await goToTab(page, 'perfil');
  await expect(page.locator('#fName')).toHaveValue(SAMPLE_PROFILE.name);
});

test('botão Usar exemplo de dev preenche o formulário', async ({ page }) => {
  await gotoApp(page);
  await goToTab(page, 'perfil');
  await page.click('#loadSampleBtn');
  await expect(page.locator('#fName')).not.toBeEmpty();
  await expect(page.locator('#fSkills')).toHaveValue(/React/); // input: o valor é value, não texto
});
