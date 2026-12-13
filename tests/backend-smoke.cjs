// Smoke test do backend (Node puro — rode com `npm run test:backend`).
// Sobe server/oauth-server.js com o fetch global simulando falha de rede
// (LinkedIn/Google fora do ar) e confirma que nenhum endpoint derruba o
// processo: o callback do LinkedIn fazia fetch sem try/catch e, no Express 4,
// a rejeição não tratada matava o servidor (bug corrigido na v5.5).
// Sem segredo de reCAPTCHA, o /api/verify-captcha retorna verified:false;
// com RECAPTCHA_SECRET, a falha de rede vira 502 com elegância.
'use strict';
const http = require('http');

const PORT = 3199;
process.env.PORT = String(PORT);
process.env.RECAPTCHA_SECRET = 'fake-secret-para-teste';
// LinkedIn sem credenciais de propósito: /auth/linkedin deve dar 500 claro.
delete process.env.LINKEDIN_CLIENT_ID;
delete process.env.LINKEDIN_CLIENT_SECRET;

// Simula a rede fora ANTES de carregar o servidor.
globalThis.fetch = async () => { throw new Error('rede simulada fora'); };

delete process.env.AI_API_KEY;
require('../server/oauth-server.js'); // o require já chama listen() na PORT de teste

function req(path, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port: PORT, path, method, headers: body ? { 'Content-Type': 'application/json' } : {} }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    r.on('error', reject);
    if (body) r.write(body);
    r.end();
  });
}

function check(name, cond) {
  if (!cond) {
    console.error('FALHOU: ' + name);
    process.exitCode = 1;
  } else {
    console.log('ok: ' + name);
  }
}

(async () => {
  // Espera o servidor subir (até 5s).
  for (let i = 0; i < 25; i++) {
    try { const h = await req('/health'); if (h.status === 200) break; } catch (e) { /* ainda subindo */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  const health = await req('/health');
  check('GET /health 200', health.status === 200);
  const root = await req('/');
  check('GET / 200 servindo o PWA', root.status === 200 && root.body.includes('EmpregaMatch'));
  const noToken = await req('/api/verify-captcha', 'POST', '{}');
  check('POST /api/verify-captcha sem token -> 400', noToken.status === 400);
  const badToken = await req('/api/verify-captcha', 'POST', '{"token":"fake"}');
  check('POST /api/verify-captcha com rede fora -> 502 sem crash', badToken.status === 502);
  const linkedin = await req('/auth/linkedin');
  check('GET /auth/linkedin sem credenciais -> 500 com mensagem clara', linkedin.status === 500 && linkedin.body.includes('LINKEDIN_CLIENT_ID'));
  const noCode = await req('/auth/linkedin/callback');
  check('GET /auth/linkedin/callback sem code -> 400', noCode.status === 400);
  const withCode = await req('/auth/linkedin/callback?code=teste123');
  check('GET /auth/linkedin/callback?code=x com rede fora -> 502 sem crash', withCode.status === 502);
  const jobs = await req('/api/jobs?q=scrum%20master');
  let jobsOk = false;
  try { const d = JSON.parse(jobs.body); jobsOk = jobs.status === 200 && d.ok === true && Array.isArray(d.jobs); } catch (e) { /* fica false */ }
  check('GET /api/jobs com fontes fora -> 200 com lista vazia, sem crash', jobsOk);
  const tailor = await req('/api/tailor', 'POST', '{"profile":{},"job":{}}');
  check('POST /api/tailor sem AI_API_KEY -> 501 ai_not_configured', tailor.status === 501 && tailor.body.includes('ai_not_configured'));
  const alive = await req('/health');
  check('servidor continua vivo depois de todos os erros', alive.status === 200);
  console.log(process.exitCode ? 'SMOKE TEST FALHOU' : 'SMOKE TEST PASSOU');
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error('ERRO NO TESTE:', e); process.exit(1); });
