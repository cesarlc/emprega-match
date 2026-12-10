// VagaMatch — Backend OAuth OPCIONAL (Node.js + Express)
// Uso: npm install express
//      LINKEDIN_CLIENT_ID=... LINKEDIN_CLIENT_SECRET=... REDIRECT_URI=http://localhost:3001/auth/linkedin/callback node oauth-server.js
// Sem este backend, o PWA roda em modo demonstração e deixa isso claro na tela.
// NUNCA coloque client_secret no PWA (front-end). Ele fica só aqui, no servidor.
const express = require('express');
const app = express();
const PORT = process.env.PORT || 3001;
const CLIENT_ID = process.env.LINKEDIN_CLIENT_ID || '';
const CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET || '';
const REDIRECT_URI = process.env.REDIRECT_URI || `http://localhost:3001/auth/linkedin/callback`;
const FRONTEND = process.env.FRONTEND_URL || 'http://localhost:8000';

app.get('/auth/linkedin', (req, res) => {
  if (!CLIENT_ID) return res.status(500).send('Configure LINKEDIN_CLIENT_ID no servidor.');
  const url = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${encodeURIComponent(CLIENT_ID)}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&scope=openid%20profile%20email`;
  res.redirect(url);
});
app.get('/auth/linkedin/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) return res.status(400).send('Sem código de autorização.');
  // Troca code -> access_token (servidor -> LinkedIn, com client_secret)
  const params = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI, client_id: CLIENT_ID, client_secret: CLIENT_SECRET });
  const r = await fetch('https://www.linkedin.com/oauth/v2/accessToken', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params });
  const data = await r.json();
  if (!data.access_token) return res.status(400).json(data);
  // TODO produção: salve o token com criptografia, associe ao usuário logado, NÃO devolva o token puro ao front.
  // Aqui, para demo local, redireciona com flag de sucesso (o PWA marca como conectado).
  res.redirect(`${FRONTEND}/index.html?linkedin=connected`);
});
app.get('/health', (req, res) => res.json({ ok: true }));
app.listen(PORT, () => console.log(`VagaMatch OAuth em http://localhost:${PORT} — configure LINKEDIN_CLIENT_ID/SECRET no .env`));
