// v5 — Internacionalização, filtros e vagas internacionais com CV em inglês
const { test, expect } = require('@playwright/test');
const { gotoApp, goToTab, seedProfile, acceptDialogs } = require('./fixtures');

// Currículo no formato real (Cargo | Empresa + linha de período + bullets),
// como o PDF exportado do LinkedIn / um currículo em PDF de verdade.
const REAL_CV_TEXT = `Ana Teste
Desenvolvedora Full-Stack | React - Node - Python
ana.teste@email.com
11999999999
São Paulo - SP
Resumo
Desenvolvedora full-stack com experiência em produtos SaaS, APIs REST e front-end em React.
Experiência
Desenvolvedora Full-Stack | Startup SaaS
2023 - 2026 • São Paulo, SP - Remoto
• Construí dashboards em React + Node e reduzi tempo de carregamento em 35%
Desenvolvedora Front-End | Agência digital
2021 - 2023 • São Paulo, SP
• Entreguei 12 sites em React e Next.js com foco em conversão
Habilidades
JavaScript, TypeScript, React, Node.js, Python, PostgreSQL, AWS, Docker, Jest
Formação
Ciência da Computação — Universidade Teste, 2020
https://www.linkedin.com/in/ana-teste
`;

test('idioma padrão é português e o seletor troca para inglês e espanhol', async ({ page }) => {
  await gotoApp(page);
  await expect(page.locator('h1')).toContainText('Você digita a vaga desejada');
  await page.selectOption('#langSelect', 'en');
  await expect(page.locator('h1')).toContainText('Type the job you want');
  await expect(page.locator('#authBtn')).toContainText('Sign in / Create account');
  await page.selectOption('#langSelect', 'es');
  await expect(page.locator('h1')).toContainText('Escribe el puesto que buscas');
  // A escolha persiste após reload:
  await page.reload();
  await expect(page.locator('h1')).toContainText('Escribe el puesto que buscas');
});

test('detecção por IP: IP da Alemanha abre o app em alemão', async ({ page }) => {
  await page.route('**/ipwho.is/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ country_code: 'DE', country: 'Germany' }) })
  );
  await gotoApp(page);
  await expect(page.locator('h1')).toContainText('Geben Sie den gewünschten Job ein', { timeout: 10 * 1000 });
  await expect(page.locator('#langSelect')).toHaveValue('de');
});

test('detecção por IP: sem IP (offline) usa o idioma do navegador', async ({ page }) => {
  await page.route('**/ipwho.is/**', (route) => route.abort());
  await gotoApp(page);
  await expect(page.locator('h1')).toContainText('Você digita a vaga desejada');
});

test('detectCountry identifica o país da localização da vaga', async ({ page }) => {
  await gotoApp(page);
  const cases = await page.evaluate(() => ({
    berlin: detectCountry('Berlin, Germany'),
    toronto: detectCountry('Toronto, Canada'),
    saoPaulo: detectCountry('São Paulo, Brasil'),
    remote: detectCountry('Remote'),
    worldwide: detectCountry('Worldwide'),
    tokyo: detectCountry('Tokyo, Japan'),
  }));
  expect(cases.berlin).toBe('DE');
  expect(cases.toronto).toBe('CA');
  expect(cases.saoPaulo).toBe('BR');
  expect(cases.remote).toBeNull();
  expect(cases.worldwide).toBeNull();
  expect(cases.tokyo).toBe('JP');
});

test('sem o toggle internacional, só aparecem vagas do Brasil', async ({ page }) => {
  await seedProfile(page);
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await expect(page.locator('#qInternational')).not.toBeChecked();
  await expect(page.locator('#qCountry')).toBeDisabled();
  await page.selectOption('#qSource', 'sample');
  await page.click('#searchBtn');
  await expect(page.locator('#jobsList .job')).toHaveCount(4);
  await expect(page.locator('#jobsList')).not.toContainText('Berlin');
});

test('com o toggle internacional, aparecem vagas de todos os países', async ({ page }) => {
  await seedProfile(page);
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await page.check('#qInternational');
  await expect(page.locator('#qCountry')).toBeEnabled();
  await page.selectOption('#qSource', 'sample');
  await page.click('#searchBtn');
  await expect(page.locator('#jobsList .job')).toHaveCount(6);
  await expect(page.locator('#jobsList')).toContainText('Berlin, Germany');
  await expect(page.locator('#jobsList')).toContainText('United States');
});

test('filtrar por país Alemanha mostra só a vaga alemã', async ({ page }) => {
  await seedProfile(page);
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await page.check('#qInternational');
  await page.selectOption('#qCountry', 'DE');
  await page.selectOption('#qSource', 'sample');
  await page.click('#searchBtn');
  await expect(page.locator('#jobsList .job')).toHaveCount(1);
  await expect(page.locator('#jobsList')).toContainText('Senior Frontend Engineer');
});

test('filtro tipo de trabalho híbrido mostra só a vaga híbrida', async ({ page }) => {
  await seedProfile(page);
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await page.selectOption('#qWorkType', 'hybrid');
  await page.selectOption('#qSource', 'sample');
  await page.click('#searchBtn');
  await expect(page.locator('#jobsList .job')).toHaveCount(1);
  await expect(page.locator('#jobsList')).toContainText('Back-End Python');
});

test('filtro tipo de vaga contrato mostra só a vaga de contrato', async ({ page }) => {
  await seedProfile(page);
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await page.check('#qInternational');
  await page.selectOption('#qJobType', 'contract');
  await page.selectOption('#qSource', 'sample');
  await page.click('#searchBtn');
  await expect(page.locator('#jobsList .job')).toHaveCount(1);
  await expect(page.locator('#jobsList')).toContainText('Backend Engineer');
});

test('vaga internacional gera currículo e carta em inglês; vaga BR, em português', async ({ page }) => {
  acceptDialogs(page);
  await seedProfile(page);
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await page.check('#qInternational');
  await page.selectOption('#qSource', 'sample');
  await page.click('#searchBtn');
  // Vaga alemã (s5) -> inglês:
  await page.locator('#jobsList .job', { hasText: 'Senior Frontend Engineer' }).locator('button', { hasText: 'Gerar currículo sob medida' }).click();
  await expect(page.locator('#previewTitle')).toContainText('Tailored résumé');
  await expect(page.locator('#previewBody')).toContainText('Summary — tailored for this job');
  await expect(page.locator('#previewBody')).toContainText('applying for the Senior Frontend Engineer (React) role');
  // textarea: o valor é value, não texto — por isso toHaveValue, não toContainText.
  await expect(page.locator('#coverLetter')).toHaveValue(/Dear /);
  await expect(page.locator('#coverLetter')).toHaveValue(/I am applying for the Senior Frontend Engineer \(React\) position/);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_tailored')));
  expect(stored[0].locale).toBe('en');
  // Vaga brasileira (s1) -> português:
  await goToTab(page, 'vagas');
  await page.locator('#jobsList .job', { hasText: 'Full-Stack React + Node' }).locator('button', { hasText: 'Gerar currículo sob medida' }).click();
  await expect(page.locator('#previewTitle')).toContainText('Currículo sob medida');
  await expect(page.locator('#previewBody')).toContainText('Resumo — adaptado para esta vaga');
  await expect(page.locator('#previewBody')).toContainText('buscando a vaga de Desenvolvedor Full-Stack');
  await expect(page.locator('#coverLetter')).toHaveValue(/Olá, equipe/);
});

test('vaga manual com país Alemanha gera currículo em inglês', async ({ page }) => {
  acceptDialogs(page);
  await seedProfile(page);
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await page.fill('#mTitle', 'Product Manager');
  await page.fill('#mCompany', 'Startup Berlin');
  await page.fill('#mCountry', 'Germany');
  await page.fill('#mDesc', 'Product Manager with Scrum, Kanban, Jira, roadmap and stakeholder management. English required.');
  await page.click('#addManualBtn');
  await page.locator('#jobsList .job', { hasText: 'Product Manager' }).locator('button', { hasText: 'Gerar currículo sob medida' }).click();
  await expect(page.locator('#previewBody')).toContainText('applying for the Product Manager role');
  await expect(page.locator('#coverLetter')).toHaveValue(/Dear Startup Berlin team/);
});

test('autofill com currículo real (Cargo | Empresa + período) extrai experiências limpas', async ({ page }) => {
  await gotoApp(page);
  await goToTab(page, 'perfil');
  await page.fill('#resumeText', REAL_CV_TEXT);
  await page.click('#autoFillTextBtn');
  await expect(page.locator('#fName')).toHaveValue('Ana Teste');
  await expect(page.locator('#fTitle')).toHaveValue('Desenvolvedora Full-Stack | React - Node - Python');
  await expect(page.locator('#fExperience')).toHaveValue(/Desenvolvedora Full-Stack \| Startup SaaS \| 2023 - 2026/);
  await expect(page.locator('#fExperience')).toHaveValue(/Construí dashboards em React \+ Node/);
});
