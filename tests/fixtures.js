// EmpregaMatch — dados e helpers compartilhados pelos testes
// O perfil de teste é fictício (dev de exemplo), não usa dados reais do Cesar.
const { expect } = require('@playwright/test');
const SAMPLE_PROFILE = {
  name: 'Ana Teste — Desenvolvedora de Software',
  title: 'Desenvolvedora Full-Stack | React • Node • Python',
  email: 'ana.teste@email.com',
  phone: '(11) 99999-9999',
  location: 'São Paulo, SP — remoto',
  summary: 'Desenvolvedora full-stack com experiência em produtos SaaS, APIs REST e front-end em React. Foco em entregar produto rápido, com testes e boa experiência do usuário.',
  experience: [
    'Desenvolvedora Full-Stack | Startup SaaS | 2023–2026 | Construí dashboards em React + Node e reduzi tempo de carregamento em 35%',
    'Desenvolvedora Front-End | Agência digital | 2021–2023 | Entreguei 12 sites em React e Next.js com foco em conversão',
  ],
  skills: ['JavaScript', 'TypeScript', 'React', 'Next.js', 'Node.js', 'Python', 'PostgreSQL', 'AWS', 'Docker', 'Git', 'Jest', 'REST'],
  education: 'Ciência da Computação — Universidade Teste, 2020',
  links: 'github.com/ana-teste',
  rawText: 'Ana Teste, Desenvolvedora Full-Stack, React, Node, Python, AWS, Docker.',
  linkedin: 'https://www.linkedin.com/in/ana-teste',
};

// Texto no formato de um PDF exportado do LinkedIn / currículo em PDF,
// usado para testar o preenchimento automático (autofill.js).
const LINKEDIN_TEXT = `Ana Teste
Desenvolvedora Full-Stack | React • Node • Python
ana.teste@email.com
11999999999
São Paulo - SP
Resumo
Desenvolvedora full-stack com experiência em produtos SaaS, APIs REST e front-end em React.
Experiência
Desenvolvedora Full-Stack | Startup SaaS | 2023–2026 | Construí dashboards em React + Node e reduzi tempo de carregamento em 35%
Desenvolvedora Front-End | Agência digital | 2021–2023 | Entreguei 12 sites em React e Next.js
Habilidades
JavaScript, TypeScript, React, Node.js, Python, PostgreSQL, AWS, Docker, Jest
Formação
Ciência da Computação — Universidade Teste, 2020
https://www.linkedin.com/in/ana-teste
`;

// Semeia o perfil no localStorage antes da página carregar (addInitScript),
// para os testes de vagas/currículo/lote não dependerem do formulário.
async function seedProfile(page, profile = SAMPLE_PROFILE) {
  await page.addInitScript((p) => {
    localStorage.setItem('empregamatch_profile', JSON.stringify(p));
  }, profile);
}

async function gotoApp(page) {
  await page.goto('/index.html');
  await page.waitForSelector('.brand strong');
  // O banner de cookies é fixo no rodapé e cobre os botões do fim da página
  // até ser dispensado — aceita logo para os cliques não serem interceptados.
  // Clica pelo botão primário (não pelo texto, que muda com o idioma).
  const banner = page.locator('#cookieBanner');
  if (await banner.isVisible()) {
    await page.locator('#cookieBanner button.btn.primary').click();
    await expect(banner).toBeHidden();
  }
}

async function goToTab(page, tab) {
  await page.click(`[data-tab="${tab}"]`);
  await page.waitForSelector(`#tab-${tab}.active`);
}

// Aceita (ou dispensa) qualquer alert/confirm que o fluxo abrir.
function acceptDialogs(page) {
  page.on('dialog', (dialog) => dialog.accept());
}

module.exports = { SAMPLE_PROFILE, LINKEDIN_TEXT, seedProfile, gotoApp, goToTab, acceptDialogs };
