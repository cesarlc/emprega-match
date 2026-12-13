// v5.8: backend agregador, compatibilidade com o perfil, respostas de
// triagem, importação pela extensão e botão de IA (sem chave configurada).
const { test, expect } = require('@playwright/test');
const { gotoApp, goToTab, seedProfile, acceptDialogs, SAMPLE_PROFILE } = require('./fixtures');

test.use({ serviceWorkers: 'block' });

const BACKEND_JOBS = {
  ok: true, total: 2, sources: { githubvagas: 1, remotive: 1 },
  jobs: [
    {
      id: 'gh-1', title: 'Scrum Master', company: 'backend-br', location: 'Remoto',
      remote: true, source: 'GitHub backend-br/vagas', url: 'https://github.com/backend-br/vagas/issues/1',
      posted: '2026-12-13', description: 'Buscamos Scrum Master com React, Node.js, PostgreSQL e AWS.', job_type: '',
    },
    {
      id: 'rm-9', title: 'Social Media Manager', company: 'X', location: 'Worldwide',
      remote: true, source: 'Remotive', url: 'https://example.com/x',
      posted: '2026-12-13', description: 'Social media', job_type: 'full_time',
    },
  ],
};

test('busca usa o backend agregador e mostra compatibilidade com o perfil', async ({ page }) => {
  await seedProfile(page);
  await page.route(/\/api\/jobs/, (route) => route.fulfill({ json: BACKEND_JOBS, headers: { 'access-control-allow-origin': '*' } }));
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await page.fill('#qTitle', 'scrum master');
  await page.click('#searchBtn');
  await expect(page.locator('#jobsList')).toContainText('GitHub backend-br/vagas');
  await expect(page.locator('#jobsList')).not.toContainText('Social Media');
  // Perfil de exemplo tem React/Node/PostgreSQL/AWS citados na vaga.
  await expect(page.locator('#jobsList .tag.match')).toContainText('Compatibilidade');
});

test('respostas de triagem salvam no perfil e copiam', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  acceptDialogs(page);
  await seedProfile(page);
  await page.route(/\/api\/jobs/, (route) => route.fulfill({ json: BACKEND_JOBS, headers: { 'access-control-allow-origin': '*' } }));
  await gotoApp(page);
  await goToTab(page, 'perfil');
  await page.fill('#aSalary', 'R$ 14.000 CLT');
  await page.fill('#aEnglish', 'Avançado');
  await page.click('#saveProfileBtn');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_profile')));
  expect(saved.answers.salary).toBe('R$ 14.000 CLT');
  await goToTab(page, 'vagas');
  await page.fill('#qTitle', 'scrum master');
  await page.click('#searchBtn');
  await page.locator('#jobsList .job button', { hasText: 'Copiar respostas de triagem' }).first().click();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('Pretensão salarial: R$ 14.000 CLT');
  expect(clip).toContain('Nível de inglês: Avançado');
});

test('importação pela extensão (#import=) coloca a vaga no topo', async ({ page }) => {
  acceptDialogs(page);
  await seedProfile(page);
  const payload = Buffer.from(JSON.stringify({
    title: 'Agile Lead', company: 'Central Ailos', location: 'Remoto — Brasil',
    url: 'https://centralailos.gupy.io/jobs/1', source: 'Extensão (gupy.io)',
    description: 'Vaga de Agile Lead com SAFe e métricas de fluxo.',
  }), 'utf8').toString('base64url');
  await page.goto('/index.html#import=' + payload);
  await page.waitForSelector('.brand strong');
  await expect(page.locator('#jobsList')).toContainText('Agile Lead');
  await expect(page.locator('#jobsList')).toContainText('Central Ailos');
});

test('botão de IA sem chave configurada explica como ativar', async ({ page }) => {
  acceptDialogs(page);
  await seedProfile(page);
  await page.route(/\/api\/jobs/, (route) => route.fulfill({ json: BACKEND_JOBS, headers: { 'access-control-allow-origin': '*' } }));
  await page.route(/\/api\/tailor/, (route) => route.fulfill({ status: 501, json: { ok: false, error: 'ai_not_configured' }, headers: { 'access-control-allow-origin': '*' } }));
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await page.fill('#qTitle', 'scrum master');
  await page.click('#searchBtn');
  await page.locator('#jobsList .job button', { hasText: 'Gerar currículo sob medida' }).first().click();
  await expect(page.locator('#resumePreview')).toBeVisible();
  await page.click('#aiRewriteBtn');
  await expect(page.locator('#aiStatus')).toContainText('AI_API_KEY');
});
