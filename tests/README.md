# Testes — Playwright

Testes de ponta a ponta do EmpregaMatch, no navegador de verdade (Chromium),
contra o PWA servido localmente. Cobrem todo o projeto:

| Arquivo | O que cobre |
|---|---|
| `01-smoke.spec.js` | App abre, topo renderiza (regressão do botão quebrado da v4.1), botões com a mesma altura, navegação das abas, cookies, manifest / SW / privacidade / termos |
| `02-profile-autofill.spec.js` | Parser do LinkedIn/PDF (`autofill.js`), preenchimento automático, salvar perfil, exemplo de dev |
| `03-jobs-tailored.spec.js` | Busca offline, vaga manual, currículo sob medida com nota ATS, resumo e carta, Central |
| `04-batch.spec.js` | Modo lote: 2 vagas → 2 currículos diferentes, selecionar todas/limpar, candidatura em lote |
| `05-tracking-accounts.spec.js` | Funil de acompanhamento, filtro por status, contas conectadas, exportar backup |
| `06-auth.spec.js` | Login local: criar conta, entrar, senha errada (usa o fallback do reCAPTCHA quando o Google não carrega) |
| `07-pdf.spec.js` | Upload de PDF do currículo (`tests/fixtures/curriculo-teste.pdf`), PDF inválido |
| `08-pwa-a11y.spec.js` | Service worker, manifest, alt em imagens, botões com texto, layout mobile |
| `09-i18n-international.spec.js` | Idioma padrão, troca de idioma e persistência, detecção por IP (Alemanha → alemão, offline → navegador), `detectCountry`, toggle internacional, filtro por país/tipo de trabalho/tipo de vaga, currículo e carta em inglês para vaga internacional e em português para vaga BR, vaga manual com país, autofill com currículo real |

## Como rodar

```bash
npm install
npx playwright install chromium
npm test            # headless
npm run test:ui     # modo interativo
npm run test:headed # navegador visível
npm run test:report # ver o relatório HTML da última execução
```

O `playwright.config.js` sobe o servidor sozinho (`python3 -m http.server 4173`)
e usa um contexto novo por teste — nada de um teste depende do localStorage do outro.

## CI

O workflow `.github/workflows/test.yml` roda `npm test` a cada push e pull request
na `main`. Atenção: o GitHub não aceita criar arquivos de workflow pela API,
então esse arquivo precisa ser criado pela interface web do GitHub (ou por `git`
local), como foi o `deploy.yml`.
