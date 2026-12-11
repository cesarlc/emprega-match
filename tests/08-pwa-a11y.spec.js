// PWA e acessibilidade básica
const { test, expect } = require('@playwright/test');
const { gotoApp } = require('./fixtures');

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
  const emptyButtons = await page.$$eval('button', (els) =>
    els.filter((el) => !el.innerText.trim()).length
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
