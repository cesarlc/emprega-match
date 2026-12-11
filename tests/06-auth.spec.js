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
