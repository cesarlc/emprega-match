// Login local (auth.js) — com fallback do reCAPTCHA quando o Google não carrega.
const { test, expect } = require('@playwright/test');
const { gotoApp, acceptDialogs } = require('./fixtures');

test('modal de login abre e criar conta + entrar funcionam (fallback offline)', async ({ page }) => {
  acceptDialogs(page); // o "Sair" pede confirm(), que precisa ser aceito
  // Bloqueia o script do Google de propósito: o teste valida o caminho
  // offline (checkbox de fallback), que é determinístico em qualquer ambiente.
  await page.route('**/recaptcha/**', (route) => route.abort());
  await gotoApp(page);
  await page.click('#authBtn');
  await expect(page.locator('#authModal')).toBeVisible();
  await page.locator('#captchaFallback').check();
  await page.fill('#authEmail', 'ana.teste@email.com');
  await page.fill('#authPass', 'senha123');
  await page.click('#signupBtn');
  await expect(page.locator('#authStatus')).toContainText('Conta criada');
  await expect(page.locator('#authBtn')).toContainText('Sair');
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_session')));
  expect(session.email).toBe('ana.teste@email.com');
  // Sair e entrar de novo com a mesma conta:
  await page.click('#authBtn'); // confirm() é aceito automaticamente
  await expect(page.locator('#authBtn')).toContainText('Entrar / Criar conta');
  await page.click('#authBtn');
  const fallback2 = page.locator('#captchaFallback');
  if (await fallback2.count()) await fallback2.check();
  await page.fill('#authEmail', 'ana.teste@email.com');
  await page.fill('#authPass', 'senha123');
  await page.click('#loginBtn');
  await expect(page.locator('#authStatus')).toContainText('Login feito');
});

test('reCAPTCHA: chave em um só lugar, modal limpo e fechar funciona', async ({ page }) => {
  await page.route('**/recaptcha/**', (route) => route.abort());
  await gotoApp(page);
  // A chave NÃO pode estar duplicada no HTML: sem class g-recaptcha e sem
  // data-sitekey, o Google não renderiza sozinho e o auth.js renderiza uma vez.
  const box = page.locator('#recaptchaBox');
  await expect(box).not.toHaveClass(/g-recaptcha/);
  await expect(box).not.toHaveAttribute('data-sitekey', /.+/);
  await page.click('#authBtn');
  await expect(page.locator('#authModal')).toBeVisible();
  // Modal limpo: sem o parágrafo de "login local" e sem o texto de status
  // do reCAPTCHA — mensagens de desenvolvedor não aparecem para o usuário.
  await expect(page.locator('[data-i18n="authText"]')).toHaveCount(0);
  await expect(page.locator('#captchaStatus')).toHaveCount(0);
  // O fallback offline continua aparecendo quando o Google não carrega.
  await expect(page.locator('#captchaFallback')).toBeVisible();
  // O botão de fechar é um SVG embutido (v5.4), não um ícone da fonte
  // Material e nem o caractere ✕: a fonte pode não carregar e o ✕ virava um
  // quadrado vazio. O SVG sempre renderiza, com ou sem a fonte.
  await expect(page.locator('#closeAuth svg')).toBeVisible();
  const iconBox = await page.locator('#closeAuth svg').boundingBox();
  expect(iconBox && iconBox.width > 0 && iconBox.height > 0).toBe(true);
  // Regressão da v5.3: o .btn.ghost tem texto branco (certo no topo escuro),
  // mas no cartão branco do modal o ícone branco sumia no fundo branco.
  // A cor calculada tem que ser a tinta escura (--ink, #0f172a).
  await expect(page.locator('#closeAuth')).toHaveCSS('color', 'rgb(15, 23, 42)');
  await page.click('#closeAuth');
  await expect(page.locator('#authModal')).toBeHidden();
});

test('login com LinkedIn: botão no modal, orientação sem backend e retorno cria sessão', async ({ page }) => {
  await page.route('**/recaptcha/**', (route) => route.abort());
  await gotoApp(page);
  await page.click('#authBtn');
  await expect(page.locator('#authModal')).toBeVisible();
  // Botão "Continuar com LinkedIn" no topo do modal, com logo SVG embutido
  // (não depende da fonte de ícones, como o X de fechar da v5.4).
  const btn = page.locator('#linkedinLoginBtn');
  await expect(btn).toBeVisible();
  await expect(btn).toContainText('Continuar com LinkedIn');
  await expect(btn.locator('svg')).toBeVisible();
  // Sem backend configurado (o servidor de teste é estático): clicar mostra
  // a orientação e NÃO sai da página nem finge que logou.
  await btn.click();
  await expect(page.locator('#authStatus')).toContainText('Contas conectadas');
  await expect(page.locator('#authModal')).toBeVisible();
  expect(page.url()).toContain('/index.html');
  // Retorno do backend depois do login no site oficial do LinkedIn:
  // cria a sessão local, marca a conta como conectada e limpa a URL.
  await page.goto('/index.html?linkedin=connected&name=Ana%20Teste&email=ana.teste%40email.com&picture=' + encodeURIComponent('http://localhost:4173/icons/icon.svg') + '&locale=pt_BR');
  await expect(page.locator('#authBtn')).toContainText('Sair');
  await expect(page.locator('#authBtn')).toContainText('Ana Teste');
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_session')));
  expect(session.provider).toBe('linkedin');
  expect(session.email).toBe('ana.teste@email.com');
  expect(session.photo).toBe('http://localhost:4173/icons/icon.svg');
  // Os dados do LinkedIn preenchem o perfil (criado na hora, se não existia):
  // nome, e-mail e foto — e a foto aparece no cartão do perfil.
  const prof = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_profile')));
  expect(prof.name).toBe('Ana Teste');
  expect(prof.email).toBe('ana.teste@email.com');
  expect(prof.photo).toBe('http://localhost:4173/icons/icon.svg');
  await expect(page.locator('#fName')).toHaveValue('Ana Teste');
  await page.click('.tab[data-tab="perfil"]'); // a foto fica na aba Perfil
  await expect(page.locator('#profileAvatar')).toBeVisible();
  await expect(page.locator('#authBtn img.avatar-top')).toHaveCount(1);
  const acc = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_accounts')));
  expect(acc.linkedin.mode).toBe('OAuth');
  expect(page.url()).not.toContain('linkedin=connected');
});

test('login com LinkedIn não sobrescreve nome já preenchido no perfil', async ({ page }) => {
  await page.route('**/recaptcha/**', (route) => route.abort());
  await gotoApp(page);
  await page.evaluate(() => localStorage.setItem('empregamatch_profile', JSON.stringify({ name: 'Nome Digitado', email: '', title: 'Dev' })));
  await page.goto('/index.html?linkedin=connected&name=Nome%20Do%20LinkedIn&email=ana%40email.com&picture=https%3A%2F%2Fmedia.licdn.com%2Fana.jpg');
  const prof = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_profile')));
  expect(prof.name).toBe('Nome Digitado'); // o que o usuário digitou fica
  expect(prof.email).toBe('ana@email.com'); // campo vazio é preenchido
  expect(prof.photo).toBe('https://media.licdn.com/ana.jpg'); // foto sempre atualiza
  expect(prof.title).toBe('Dev'); // resto do perfil intacto
});

test('senha errada não entra', async ({ page }) => {
  await page.route('**/recaptcha/**', (route) => route.abort());
  await gotoApp(page);
  await page.evaluate(() => {
    const users = { 'ana.teste@email.com': { hash: 'hash-invalido', createdAt: new Date().toISOString() } };
    localStorage.setItem('empregamatch_users', JSON.stringify(users));
  });
  await page.click('#authBtn');
  await page.locator('#captchaFallback').check();
  await page.fill('#authEmail', 'ana.teste@email.com');
  await page.fill('#authPass', 'senha-errada');
  page.once('dialog', (d) => d.accept());
  await page.click('#loginBtn');
  await expect(page.locator('#authBtn')).toContainText('Entrar / Criar conta');
});

test('LinkedIn com mesmo e-mail unifica com a conta local e mostra o nome', async ({ page }) => {
  acceptDialogs(page);
  await page.route('**/recaptcha/**', (route) => route.abort());
  await gotoApp(page);
  // Conta local criada antes, com o mesmo e-mail do LinkedIn:
  await page.click('#authBtn');
  await page.locator('#captchaFallback').check();
  await page.fill('#authEmail', 'cesar@email.com');
  await page.fill('#authPass', 'senha123');
  await page.click('#signupBtn');
  await expect(page.locator('#authBtn')).toContainText('Sair');
  await page.click('#authBtn'); // sair
  // Retorno do LinkedIn com o mesmo e-mail:
  await page.goto('/index.html?linkedin=connected&name=Cesar%20Teste&email=cesar%40email.com');
  await expect(page.locator('#authBtn')).toContainText('Cesar Teste');
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_session')));
  expect(session.provider).toBe('linkedin+local');
  const users = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_users')));
  expect(users['cesar@email.com'].linkedin).toBe(true);
  expect(users['cesar@email.com'].hash).toBeTruthy(); // senha mantida
  expect(users['cesar@email.com'].name).toBe('Cesar Teste');
  // E a senha antiga continua entrando, agora mostrando o nome:
  await page.click('#authBtn'); // sair
  await page.click('#authBtn');
  const fb = page.locator('#captchaFallback');
  await fb.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  if (await fb.count()) await fb.check();
  await page.fill('#authEmail', 'cesar@email.com');
  await page.fill('#authPass', 'senha123');
  await page.click('#loginBtn');
  await expect(page.locator('#authBtn')).toContainText('Cesar Teste');
});

test('conta criada pelo LinkedIn ganha senha e unifica', async ({ page }) => {
  acceptDialogs(page);
  await page.route('**/recaptcha/**', (route) => route.abort());
  await gotoApp(page);
  await page.goto('/index.html?linkedin=connected&name=Ana%20LinkedIn&email=ana2%40email.com');
  await expect(page.locator('#authBtn')).toContainText('Ana LinkedIn');
  await page.click('#authBtn'); // sair
  await page.click('#authBtn');
  const fb = page.locator('#captchaFallback');
  await fb.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  if (await fb.count()) await fb.check();
  await page.fill('#authEmail', 'ana2@email.com');
  await page.fill('#authPass', 'senha456');
  await page.click('#signupBtn');
  await expect(page.locator('#authStatus')).toContainText('unificadas');
  const users = await page.evaluate(() => JSON.parse(localStorage.getItem('empregamatch_users')));
  expect(users['ana2@email.com'].linkedin).toBe(true);
  expect(users['ana2@email.com'].hash).toBeTruthy();
});

test('URL de callback colada como backend não quebra o login LinkedIn', async ({ page }) => {
  await page.route('**/recaptcha/**', (route) => route.abort());
  await gotoApp(page);
  await page.evaluate(() => localStorage.setItem('empregamatch_oauth', JSON.stringify({ backend: location.origin + '/auth/linkedin/callback' })));
  let requested = '';
  await page.route('**/auth/linkedin**', (route) => { requested = route.request().url(); route.fulfill({ status: 200, body: 'ok' }); });
  await page.click('#authBtn');
  await page.click('#linkedinLoginBtn');
  await page.waitForTimeout(500);
  expect(requested).toContain('/auth/linkedin');
  expect(requested).not.toContain('callback');
});
