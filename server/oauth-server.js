// EmpregaMatch — Backend OAuth + servidor do PWA (Node.js + Express)
// Uso local: npm install express
//      LINKEDIN_CLIENT_ID=... LINKEDIN_CLIENT_SECRET=... REDIRECT_URI=http://localhost:3001/auth/linkedin/callback node oauth-server.js
// Uso em produção (Hostinger Node / NextStageFlow): start = node server/oauth-server.js
//   O servidor também serve o PWA estático (index.html etc.) na raiz (/).
//   Antes desta correção, só existiam /auth/* e /health, por isso a raiz
//   respondia "Cannot GET /" no Express.
// NUNCA coloque client_secret no PWA (front-end). Ele fica só aqui, no servidor.
const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
app.use(express.json());
const PORT = process.env.PORT || 3001;
const CLIENT_ID = process.env.LINKEDIN_CLIENT_ID || '';
const CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET || '';
const RECAPTCHA_SECRET = process.env.RECAPTCHA_SECRET || '';
const REDIRECT_URI = process.env.REDIRECT_URI || `http://localhost:3001/auth/linkedin/callback`;
const FRONTEND = process.env.FRONTEND_URL || '';

// Pasta do PWA: a pasta-pai de server/ (onde está index.html).
// Se por algum motivo index.html não estiver lá, usa a própria pasta server/.
const STATIC_ROOT = fs.existsSync(path.join(__dirname, '..', 'index.html'))
  ? path.join(__dirname, '..')
  : __dirname;

// Serve o PWA estático. sw.js e manifest.json nunca ficam em cache,
// para a nova versão chegar aos usuários.
app.use(express.static(STATIC_ROOT, {
  setHeaders(res, filePath) {
    if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.json')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
}));

app.get('/', (req, res) => {
  res.sendFile(path.join(STATIC_ROOT, 'index.html'));
});

app.get('/auth/linkedin', (req, res) => {
  if (!CLIENT_ID) return res.status(500).send('Configure LINKEDIN_CLIENT_ID no servidor.');
  const url = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${encodeURIComponent(CLIENT_ID)}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&scope=openid%20profile%20email&state=linkedin`;
  res.redirect(url);
});
app.get('/auth/linkedin/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) return res.status(400).send('Sem código de autorização.');
  // Troca code -> access_token (servidor -> LinkedIn, com client_secret).
  // O try/catch é obrigatório: no Express 4, uma rejeição de fetch aqui
  // (rede fora, LinkedIn fora) não é capturada e derruba o processo.
  let r;
  try {
    const params = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI, client_id: CLIENT_ID, client_secret: CLIENT_SECRET });
    r = await fetch('https://www.linkedin.com/oauth/v2/accessToken', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params });
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'falha ao falar com o LinkedIn' });
  }
  const data = await r.json();
  if (!data.access_token) return res.status(400).json(data);
  // Busca nome e e-mail do usuário (escopos openid/profile/email) para o
  // front mostrar quem entrou e preencher o perfil. Se o userinfo falhar,
  // o login segue só com a flag de sucesso — nunca derruba o processo.
  // TODO produção: salve o token com criptografia, associe ao usuário logado, NÃO devolva o token puro ao front.
  let info = {};
  try {
    const ur = await fetch('https://api.linkedin.com/v2/userinfo', { headers: { Authorization: 'Bearer ' + data.access_token } });
    if (ur.ok) info = await ur.json();
  } catch (e) { /* sem userinfo — segue só com a flag */ }
  const qs = new URLSearchParams({ linkedin: 'connected' });
  if (info.name) qs.set('name', info.name);
  if (info.email) qs.set('email', info.email);
  if (info.picture) qs.set('picture', info.picture);
  if (info.locale) qs.set('locale', typeof info.locale === 'string' ? info.locale : (info.locale.language || ''));
  const frontend = FRONTEND || '';
  res.redirect(`${frontend}/index.html?${qs.toString()}`);
});
app.get('/health', (req, res) => res.json({ ok: true }));

// Validação do reCAPTCHA v2 no servidor (a Secret NUNCA vai para o front-end).
// O front chama POST /api/verify-captcha {token} depois que o usuário resolve
// o desafio; sem RECAPTCHA_SECRET configurado, responde verified:false e o
// front mantém só a validação feita no navegador.
app.post('/api/verify-captcha', async (req, res) => {
  const token = req.body && req.body.token;
  if (!token) return res.status(400).json({ ok: false, error: 'missing token' });
  if (!RECAPTCHA_SECRET) return res.json({ ok: true, verified: false, reason: 'RECAPTCHA_SECRET não configurado no servidor' });
  try {
    const params = new URLSearchParams({ secret: RECAPTCHA_SECRET, response: token });
    const r = await fetch('https://www.google.com/recaptcha/api/siteverify', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params });
    const data = await r.json();
    return res.json({ ok: !!data.success, verified: true });
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'falha ao validar com o Google' });
  }
});
app.listen(PORT, () => console.log(`EmpregaMatch em http://localhost:${PORT} — servindo ${STATIC_ROOT}`));
