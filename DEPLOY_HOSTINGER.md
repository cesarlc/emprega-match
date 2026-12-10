# EmpregaMatch na Hostinger — passo a passo

## O que funciona onde
| Parte | Hostinger compartilhada (hPanel) | VPS / hospedagem Node.js |
|---|---|---|
| PWA completo (perfil, busca, currículo sob medida, acompanhamento, login local, reCAPTCHA) | ✅ Sim — é só site estático | ✅ Sim |
| `server/oauth-server.js` (OAuth real do LinkedIn) | ❌ Não — hospedagem compartilhada não roda Node.js contínuo | ✅ Sim — rode com `node oauth-server.js` ou PM2 |

**Recomendado para começar:** suba só os arquivos estáticos na hospedagem compartilhada. O app funciona 100% e o LinkedIn fica em “login assistido / modo demonstração” até você ter um VPS. Nada quebra.

## 1. Na Hostinger (hPanel)
1. Domínios → crie o domínio ou subdomínio (ex.: `empregamatch.seudominio.com`).
2. SSL → ative o SSL gratuito (Let's Encrypt) e force HTTPS. **PWA exige HTTPS.**
3. Se for usar Git: Hospedagem → Git → conecte este repositório e a branch `main`, pasta `public_html` (ou a pasta do subdomínio).

## 2. Envie os arquivos
Opção A — Git (recomendada): conecte o repositório `cesarlc/vagas-match` no deploy do hPanel e faça deploy da branch `main`.
Opção B — manual: no Gerenciador de Arquivos, envie **todo o conteúdo** da pasta `empregamatch-pwa/` para `public_html/` (ou `domains/empregamatch.seudominio.com/public_html/`), incluindo o arquivo oculto `.htaccess`.
Opção C — ZIP: suba o `empregamatch-pwa-hostinger.zip`, extraia na pasta e mova os arquivos para a raiz de `public_html`.

## 3. Confira
Abra `https://SEU-DOMINIO/` — deve abrir a Central do EmpregaMatch.
Confira também:
- `https://SEU-DOMINIO/privacidade.html`
- `https://SEU-DOMINIO/termos.html`
- `https://SEU-DOMINIO/manifest.json` (deve baixar o JSON)
- No Chrome → DevTools → Application → Service Workers: deve mostrar o worker ativo.

## 4. reCAPTCHA v2 (produção)
1. https://www.google.com/recaptcha/admin → criar site → tipo **v2 Caixa de seleção**.
2. Domínios: coloque `SEU-DOMINIO` (sem `https://`).
3. Copie a **Site Key** para `auth.js` (`RECAPTCHA_SITE_KEY`) e para o `data-sitekey` em `index.html`.
4. Guarde a **Secret Key** — ela só vai para o backend, nunca no front-end.

## 5. LinkedIn OAuth real (só com VPS / Node)
1. LinkedIn Developers → seu app → Redirect URL: `https://SEU-DOMINIO/auth/linkedin/callback`
2. No VPS: `cd server && npm install && cp .env.example .env` — preencha as chaves.
3. Rode com PM2: `pm2 start oauth-server.js --name empregamatch-oauth`
4. No PWA, aba Contas → configure a URL do backend (`https://SEU-DOMINIO:3001` ou seu proxy reverso) e o Client ID.
5. Sem VPS, deixe o backend vazio — o app usa o modo demonstração e avisa isso na tela.

## 6. Atualizar depois
Faça o push para o GitHub (`main`) e redeploy no hPanel, ou reenvie os arquivos. O `.htaccess` impede cache do `sw.js` e do `manifest.json`, então a nova versão chega aos usuários.
