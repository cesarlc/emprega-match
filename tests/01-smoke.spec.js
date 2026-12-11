// Smoke: o app abre, o topo não está quebrado e as abas navegam.
const { test, expect } = require('@playwright/test');
const { gotoApp, goToTab } = require('./fixtures');

test('abre com o nome EmpregaMatch e o topo renderiza os ícones', async ({ page }) => {
  await gotoApp(page);
  await expect(page).toHaveTitle(/EmpregaMatch/);
  await expect(page.locator('.brand strong')).toHaveText('EmpregaMatch');
  await expect(page.locator('#authBtn')).toBeVisible();
  await expect(page.locator('#exportDataBtn')).toBeVisible();
  await expect(page.locator('#installBtn')).toBeHidden();
});

test('botão Entrar / Criar conta não mostra código HTML (regressão v4.1)', async ({ page }) => {
  await gotoApp(page);
  const btn = page.locator('#authBtn');
  await expect(btn).toContainText('Entrar / Criar conta');
  const text = await btn.innerText();
  expect(text).not.toContain('<span');
  expect(text).not.toContain('material-symbols-rounded');
  // O ícone existe como elemento, não como texto:
  await expect(btn.locator('.material-symbols-rounded')).toHaveText('lock');
});

test('todos os botões do topo têm a mesma altura (40px)', async ({ page }) => {
  await gotoApp(page);
  // Só os visíveis: o "Instalar app" fica hidden até o navegador oferecer a instalação.
  const heights = await page.$$eval('.top-actions .btn:visible', (els) =>
    els.map((el) => el.getBoundingClientRect().height)
  );
  expect(heights.length).toBeGreaterThanOrEqual(3);
  for (const h of heights) expect(h).toBe(40);
});

test('abas navegam: Central, Perfil, Contas, Buscar vagas, Acompanhamento, Sob medida', async ({ page }) => {
  await gotoApp(page);
  for (const tab of ['perfil', 'contas', 'vagas', 'acompanhamento', 'sobmedida']) {
    await goToTab(page, tab);
    await expect(page.locator(`#tab-${tab}`)).toBeVisible();
  }
  await goToTab(page, 'central');
  await expect(page.locator('#centralStats')).toBeVisible();
});

test('banner de cookies aparece e aceitar esconde', async ({ page }) => {
  // Vai direto, sem o helper gotoApp (que já aceita o banner sozinho).
  await page.goto('/index.html');
  await page.waitForSelector('.brand strong');
  await expect(page.locator('#cookieBanner')).toBeVisible();
  await page.locator('#cookieBanner button', { hasText: 'Aceitar' }).click();
  await expect(page.locator('#cookieBanner')).toBeHidden();
  const stored = await page.evaluate(() => localStorage.getItem('empregamatch_cookies'));
  expect(stored).toBe('aceitos');
});

test('manifest, service worker, privacidade e termos carregam', async ({ page }) => {
  const manifest = await page.request.get('/manifest.json');
  expect(manifest.ok()).toBeTruthy();
  const data = await manifest.json();
  expect(data.short_name).toBe('EmpregaMatch');
  expect(await page.request.get('/sw.js').then((r) => r.ok())).toBeTruthy();
  expect(await page.request.get('/icons/icon.svg').then((r) => r.ok())).toBeTruthy();
  expect(await page.request.get('/icons/logo-empregamatch-512.png').then((r) => r.ok())).toBeTruthy();
  await page.goto('/privacidade.html');
  await expect(page.locator('body')).toContainText('Privacidade');
  await page.goto('/termos.html');
  await expect(page.locator('body')).toContainText('Termos');
});
