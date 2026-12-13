// Regressão (13/12/2026): buscar "scrum master" trazia Social Media Expert
// e Werkstudent porque a Arbeitnow ignora o ?search= e não havia filtro pelo
// título. Também: descrição com entidades HTML aparecendo na tela e data
// 21/01/1970 (created_at em segundos tratado como milissegundos).
const { test, expect } = require('@playwright/test');
const { gotoApp, goToTab } = require('./fixtures');

// Sem service worker, o page.route intercepta as APIs (com SW, ele busca direto).
test.use({ serviceWorkers: 'block' });

const ARBEITNOW = {
  data: [
    {
      slug: 'scrum-master-1', title: 'Scrum Master (Remote)', company_name: 'Empresa A',
      location: 'Remote', job_types: ['full_time'], url: 'https://example.com/1',
      created_at: 1797186008,
      description: '&lt;div class=&quot;content&quot;&gt;&lt;p&gt;About the role&lt;/p&gt;&lt;/div&gt;',
    },
    {
      slug: 'social-1', title: 'Freelance Social Media Expert – AI Training', company_name: 'Humansignal',
      location: 'Remote', job_types: ['freelance'], url: 'https://example.com/2',
      created_at: 1797186008, description: '<p>Real-world data</p>',
    },
    {
      slug: 'agile-coach-1', title: 'Agile Coach', company_name: 'Empresa B',
      location: 'Remote', job_types: ['full_time'], url: 'https://example.com/3',
      created_at: 1797186008, description: '<p>Coaching de times</p>',
    },
    {
      slug: 'agile-test-1', title: 'Senior Agile Test Engineer', company_name: 'Empresa E',
      location: 'Remote', job_types: ['full_time'], url: 'https://example.com/7',
      created_at: 1797186008, description: '<p>Testes</p>',
    },
    {
      slug: 'werk-1', title: 'Werkstudent Planning Mobiele Audiciens (m/v/d)', company_name: 'Audibene',
      location: 'Berlin, Berlin', job_types: [], url: 'https://example.com/4',
      created_at: 1797186008, description: '<p>Studeer je</p>',
    },
  ],
};

const REMOTIVE = {
  jobs: [
    {
      id: 1, title: 'Senior Scrum Master', company_name: 'Empresa C',
      candidate_required_location: 'Worldwide', url: 'https://example.com/5',
      publication_date: '2026-12-12T10:00:00', job_type: 'full_time',
      description: '<p>Lead agile ceremonies</p>',
    },
    {
      id: 2, title: 'Customer Support Specialist', company_name: 'Empresa D',
      candidate_required_location: 'Worldwide', url: 'https://example.com/6',
      publication_date: '2026-12-12T10:00:00', job_type: 'full_time',
      description: '<p>Help customers</p>',
    },
  ],
};

test('busca filtra pelo título: "scrum master" só traz Scrum/Agile', async ({ page }) => {
  await page.route(/arbeitnow\.com/, (route) => route.fulfill({ json: ARBEITNOW, headers: { 'access-control-allow-origin': '*' } }));
  await page.route(/remotive\.com/, (route) => route.fulfill({ json: REMOTIVE, headers: { 'access-control-allow-origin': '*' } }));
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await page.fill('#qTitle', 'scrum master');
  await page.click('#searchBtn');

  const titles = page.locator('#jobsList .job h4, #jobsList .job h3, #jobsList .job .job-title');
  await expect(page.locator('#jobsList')).toContainText('Scrum Master (Remote)');
  await expect(page.locator('#jobsList')).toContainText('Senior Scrum Master');
  await expect(page.locator('#jobsList')).toContainText('Agile Coach'); // cargo equivalente
  await expect(page.locator('#jobsList')).not.toContainText('Social Media');
  await expect(page.locator('#jobsList')).not.toContainText('Werkstudent');
  await expect(page.locator('#jobsList')).not.toContainText('Customer Support');
  await expect(page.locator('#jobsList')).not.toContainText('Agile Test Engineer');
  // Descrição limpa, sem entidades HTML na tela
  await expect(page.locator('#jobsList')).not.toContainText('&lt;');
  await expect(page.locator('#jobsList')).toContainText('About the role');
  // Data real, não 1970
  await expect(page.locator('#jobsList')).not.toContainText('1970');
});

const FILTER_FIXTURE = {
  data: [
    {
      slug: 'sm-remote', title: 'Scrum Master', company_name: 'Remota SA',
      location: 'Remote', job_types: ['full_time'], url: 'https://example.com/a',
      created_at: 1797186008, description: '<p>Times ágeis</p>',
    },
    {
      slug: 'sm-berlin', title: 'Scrum Master', company_name: 'Berlin GmbH',
      location: 'Berlin, Germany', job_types: ['full_time'], url: 'https://example.com/b',
      created_at: 1797186008, description: '<p>Remote work possible sometimes</p>',
    },
    {
      slug: 'ac-sp', title: 'Agile Coach', company_name: 'Paulista PJ',
      location: 'São Paulo, Brasil', job_types: ['contract'], url: 'https://example.com/c',
      created_at: 1797186008, description: '<p>Contrato PJ</p>',
    },
  ],
};

test('todos os filtros valem: título + remoto + tipo de vaga + localização', async ({ page }) => {
  await page.route(/arbeitnow\.com/, (route) => route.fulfill({ json: FILTER_FIXTURE, headers: { 'access-control-allow-origin': '*' } }));
  await page.route(/remotive\.com/, (route) => route.fulfill({ json: { jobs: [] }, headers: { 'access-control-allow-origin': '*' } }));
  await page.route(/jobicy\.com/, (route) => route.fulfill({ json: { jobs: [] }, headers: { 'access-control-allow-origin': '*' } }));
  await gotoApp(page);
  await goToTab(page, 'vagas');
  await page.check('#qInternational');
  await page.fill('#qTitle', 'scrum master');

  // Só remoto: a vaga presencial de Berlim fica fora, mesmo citando "remote" na descrição.
  await page.selectOption('#qWorkType', 'remote');
  await page.click('#searchBtn');
  await expect(page.locator('#jobsList')).toContainText('Remota SA');
  await expect(page.locator('#jobsList')).not.toContainText('Berlin GmbH');
  await expect(page.locator('#searchStatus')).toContainText('filtros');

  // Tipo de vaga contrato: só a Agile Coach PJ de São Paulo.
  await page.selectOption('#qWorkType', '');
  await page.selectOption('#qJobType', 'contract');
  await page.click('#searchBtn');
  await expect(page.locator('#jobsList')).toContainText('Paulista PJ');
  await expect(page.locator('#jobsList')).not.toContainText('Remota SA');
  await expect(page.locator('#jobsList')).not.toContainText('Berlin GmbH');

  // Localização Brasil: vaga brasileira + remota global, sem a alemã.
  await page.selectOption('#qJobType', '');
  await page.fill('#qLocation', 'Brasil');
  await page.click('#searchBtn');
  await expect(page.locator('#jobsList')).toContainText('Paulista PJ');
  await expect(page.locator('#jobsList')).toContainText('Remota SA');
  await expect(page.locator('#jobsList')).not.toContainText('Berlin GmbH');
});
