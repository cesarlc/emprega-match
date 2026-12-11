// EmpregaMatch — Configuração do Playwright
// Roda os testes contra o PWA servido localmente (sem build, sem servidor Node:
// python3 -m http.server, igual ao que o README recomenda para rodar local).
// Uso:
//   npm install
//   npx playwright install chromium
//   npm test            (headless)
//   npm run test:ui     (modo interativo)
//   npm run test:headed (navegador visível)
const { defineConfig, devices } = require('@playwright/test');

const PORT = process.env.PW_PORT || 4173;

module.exports = defineConfig({
  testDir: './tests',
  timeout: 30 * 1000,
  expect: { timeout: 5 * 1000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    // O app detecta o idioma pelo navegador quando não há IP: pt-BR aqui
    // garante que a suíte rode em português por padrão.
    locale: 'pt-BR',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: {
    command: `python3 -m http.server ${PORT}`,
    url: `http://localhost:${PORT}/index.html`,
    reuseExistingServer: !process.env.CI,
    timeout: 20 * 1000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
