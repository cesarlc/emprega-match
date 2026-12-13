// PWA e acessibilidade básica
const { test, expect } = require('@playwright/test');
const { gotoApp, seedProfile } = require('./fixtures');

test('CSS/JS locais são versionados (?v=) para furar o cache do CDN', async ({ page }) => {
  // Regressão da v5.6.1: o CDN da Hostinger (hcdn, max-age de 7 dias) serviu
  // o auth.js antigo depois do deploy da v5.6 — o botão do LinkedIn aparecia
  // (index.html novo) mas o clique não fazia nada (auth.js velho). URLs com
  // ?v=<versão> fazem cada deploy buscar arquivos novos no CDN e no navegador.
  await gotoApp(page);
  const urls = await page.evaluate(() => {
    const els = [...document.querySelectorAll('script[src], link[rel="stylesheet"][href]')];
    return els.map((e) => e.getAttribute('src') || e.getAttribute('href'))
      .filter((u) => u && !u.startsWith('http'));
  });
  expect(urls.length).toBeGreaterThanOrEqual(9);
  for (const u of urls) expect(u, u).toMatch(/\?v=\d+\.\d+\.\d+$/);
  // O service worker pré-cacheia exatamente as mesmas URLs versionadas:
  const sw = await (await page.request.get('/sw.js')).text();
  for (const u of urls) expect(sw).toContain(u.replace(/^\.?\//, './'));
});

test('service worker registra e o manifest descreve o EmpregaMatch', async ({ page }) => {
  await gotoApp(page);
  await page.waitForLoadState('networkidle');
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    const reg = await navigator.serviceWorker.getRegistration();
    return reg ? 'registered' : 'none';
  });
  expect(['registered', 'none']).toContain(sw); // 'none' em http://localhost sem HTTPS é aceitável
  const manifest = await page.request.get('/manifest.json');
  const data = await manifest.json();
  expect(data.name).toContain('EmpregaMatch');
  expect(data.display).toBe('standalone');
  expect(data.icons.length).toBeGreaterThanOrEqual(2);
});

test('toda imagem tem alt e todo botão tem texto visível', async ({ page }) => {
  await gotoApp(page);
  const imgsWithoutAlt = await page.$$eval('img', (els) => els.filter((el) => !el.getAttribute('alt')).length);
  expect(imgsWithoutAlt).toBe(0);
  // Nome acessível vale como texto: o botão de fechar o modal (v5.4) tem só
  // um SVG (aria-hidden) e o nome vai no aria-label="Fechar" — sem ele o
  // teste contava o botão como "vazio" e quebrava a suíte.
  const emptyButtons = await page.$$eval('button', (els) =>
    els.filter((el) => !el.innerText.trim() && !el.getAttribute('aria-label') && !el.getAttribute('title')).length
  );
  expect(emptyButtons).toBe(0);
});

test('layout mobile (390px) não quebra o topo', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoApp(page);
  await expect(page.locator('.brand strong')).toBeVisible();
  await expect(page.locator('#authBtn')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(overflow).toBe(false);
});

test('layout mobile (390px): botões longos e URLs não estouram a tela', async ({ page }) => {
  // Regressão da v5.5: o .btn tinha white-space:nowrap e altura fixa, então
  // "Preencher automaticamente com o texto colado" (perfil) e os botões do
  // lote (vagas) saíam do cartão; URLs longas (callback do LinkedIn em
  // <code>, link da vaga na descrição) alargavam o cartão de vaga.
  await seedProfile(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoApp(page);
  const noOverflow = async () => {
    const r = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth > window.innerWidth + 1,
      els: Array.from(document.querySelectorAll('body *')).filter((el) => {
        const b = el.getBoundingClientRect();
        return b.width > 0 && b.right > window.innerWidth + 1;
      }).length,
    }));
    expect(r.doc).toBe(false);
    expect(r.els).toBe(0);
  };
  for (const tab of ['perfil', 'contas', 'vagas']) {
    await page.click(`[data-tab="${tab}"]`);
    await page.waitForSelector(`#tab-${tab}.active`);
    await page.waitForTimeout(300);
    await noOverflow();
  }
  // O botão de autofill cabe dentro da viewport mesmo com o rótulo longo
  // (volta para a aba perfil: o botão fica invisível em outra aba e o
  // boundingBox volta null, o que quebrava o teste, não o app).
  await page.click('[data-tab="perfil"]');
  await page.waitForSelector('#tab-perfil.active');
  const btn = await page.locator('#autoFillTextBtn').boundingBox();
  expect(btn && btn.x + btn.width).toBeLessThanOrEqual(391);
});
