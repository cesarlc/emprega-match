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

// Pasta do PWA: sobe a partir da pasta deste arquivo procurando index.html
// (na própria pasta ou num public_html vizinho). Layouts reais:
// - repo: server/oauth-server.js, site na pasta-pai;
// - Hostinger: app em hbuilds/versions/<id>/nodejs e site no public_html
//   do domínio ou da conta (deploy FTP) — sem isso a página inicial
//   respondia 404 mesmo com o backend no ar (13/12/2026).
function findStaticRoot() {
  let dir = __dirname;
  for (let i = 0; i < 8; i++) {
    if (fs.existsSync(path.join(dir, 'index.html'))) return dir;
    const pub = path.join(dir, 'public_html');
    if (fs.existsSync(path.join(pub, 'index.html'))) return pub;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  if (process.env.HOME) {
    const pub = path.join(process.env.HOME, 'public_html');
    if (fs.existsSync(path.join(pub, 'index.html'))) return pub;
  }
  return __dirname;
}
const STATIC_ROOT = findStaticRoot();

// Serve o PWA estático. sw.js e manifest.json nunca ficam em cache,
// para a nova versão chegar aos usuários.
app.use(express.static(STATIC_ROOT, {
  setHeaders(res, filePath) {
    if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.json')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
}));

app.get('/', (req, res, next) => {
  const indexFile = path.join(STATIC_ROOT, 'index.html');
  if (!fs.existsSync(indexFile)) return next();
  res.sendFile(indexFile);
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
  // O id_token (OIDC) já traz nome/e-mail/foto e veio direto do endpoint de
  // token do LinkedIn por HTTPS com o client_secret — serve de base mesmo
  // se o userinfo falhar (foi o que aconteceu em 13/12/2026: login ok, mas
  // o topo mostrou "Sair (linkedin)" sem nome nem e-mail).
  try {
    if (data.id_token) {
      const payload = JSON.parse(Buffer.from(data.id_token.split('.')[1], 'base64url').toString('utf8'));
      info = { name: payload.name, email: payload.email, picture: payload.picture, locale: payload.locale };
    }
  } catch (e) { /* id_token ilegível — tenta o userinfo */ }
  try {
    const ur = await fetch('https://api.linkedin.com/v2/userinfo', { headers: { Authorization: 'Bearer ' + data.access_token } });
    if (ur.ok) info = { ...info, ...(await ur.json()) };
    else console.warn('LinkedIn userinfo respondeu', ur.status);
  } catch (e) { console.warn('LinkedIn userinfo falhou:', e.message); }
  const qs = new URLSearchParams({ linkedin: 'connected' });
  if (info.name) qs.set('name', info.name);
  if (info.email) qs.set('email', info.email);
  if (info.picture) qs.set('picture', info.picture);
  if (info.locale) qs.set('locale', typeof info.locale === 'string' ? info.locale : (info.locale.language || ''));
  // Se FRONTEND_URL for colado com o caminho do callback, limpa o sufixo
  // para o retorno não virar /auth/linkedin/callback/index.html.
  const frontend = (FRONTEND || '').replace(/\/auth\/linkedin(\/callback)?\/?$/,'').replace(/\/$/,'');
  res.redirect(`${frontend}/index.html?${qs.toString()}`);
});
// URL montada errada por cliente antigo (/auth/linkedin/callback/auth/linkedin):
// em vez de 404, manda para o login certo.
app.get('/auth/linkedin/callback/auth/linkedin', (req, res) => res.redirect('/auth/linkedin'));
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

// ---------- Agregador de vagas (v5.8) ----------
// O navegador só alcança poucas APIs (CORS) e elas são fracas para alguns
// cargos. O backend busca em mais fontes públicas e gratuitas, normaliza
// tudo no mesmo formato e guarda em cache por 30 min. O front continua
// aplicando TODOS os filtros (título, localização, tipo etc.).
// Fontes: Arbeitnow, Remotive, Jobicy, RemoteOK, Himalayas,
// We Work Remotely (RSS) e repositórios brasileiros de vagas no GitHub
// (issues públicas — vagas reais do Brasil, sem chave).
const JOBS_CACHE = new Map(); // chave -> {at, jobs}
const JOBS_TTL_MS = 30 * 60 * 1000;
const GITHUB_VAGAS_REPOS = ['backend-br/vagas', 'frontendbr/vagas', 'react-brasil/vagas', 'soujava/vagas-java', 'qa-brasil/vagas'];

function cleanText(html) {
  return String(html || '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2000);
}
function postedDate(v) {
  if (!v) return '';
  const d = typeof v === 'number' ? new Date(v < 1e12 ? v * 1000 : v) : new Date(v);
  return isNaN(d) ? '' : d.toISOString().slice(0, 10);
}
async function fetchJson(url, headers) {
  const r = await fetch(url, { headers: Object.assign({ 'User-Agent': 'EmpregaMatch/5.8 (+https://emprega-match.nextstageflow.tech)' }, headers || {}) });
  if (!r.ok) throw new Error(url + ' -> ' + r.status);
  return r.json();
}
async function fetchText(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'EmpregaMatch/5.8 (+https://emprega-match.nextstageflow.tech)' } });
  if (!r.ok) throw new Error(url + ' -> ' + r.status);
  return r.text();
}
const JOB_SOURCES = {
  arbeitnow: async (q) => {
    const d = await fetchJson('https://www.arbeitnow.com/api/job-board-api?search=' + encodeURIComponent(q));
    return (d.data || []).map(j => ({ id: 'an-' + j.slug, title: j.title, company: j.company_name, location: j.location || 'Remoto', remote: /remote/i.test(j.location || '') || /remote/i.test((j.job_types || []).join(' ')), source: 'Arbeitnow', url: j.url, posted: postedDate(j.created_at), description: cleanText(j.description), job_types: (j.job_types || []).join(' ') }));
  },
  remotive: async (q) => {
    const d = await fetchJson('https://remotive.com/api/remote-jobs?search=' + encodeURIComponent(q) + '&limit=50');
    return (d.jobs || []).map(j => ({ id: 'rm-' + j.id, title: j.title, company: j.company_name, location: j.candidate_required_location || 'Remoto', remote: true, source: 'Remotive', url: j.url, posted: postedDate(j.publication_date), description: cleanText(j.description), job_type: j.job_type || '' }));
  },
  jobicy: async (q) => {
    const tag = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/)[0] || 'developer';
    const urls = ['https://jobicy.com/api/v2/remote-jobs?count=50&tag=' + encodeURIComponent(tag)];
    if (tag !== 'agile' && /scrum|agil/.test(q.toLowerCase())) urls.push('https://jobicy.com/api/v2/remote-jobs?count=50&tag=agile');
    const all = [];
    for (const u of urls) {
      const d = await fetchJson(u);
      all.push(...(d.jobs || []).map(j => ({ id: 'jb-' + j.id, title: j.jobTitle, company: j.companyName, location: j.jobGeo || 'Remoto', remote: true, source: 'Jobicy', url: j.url, posted: postedDate(j.pubDate), description: cleanText(j.jobDescription || j.jobExcerpt), job_type: (j.jobType || []).join(' ') })));
    }
    return all;
  },
  remoteok: async () => {
    const d = await fetchJson('https://remoteok.com/api');
    return (Array.isArray(d) ? d : []).filter(j => j && j.position).map(j => ({ id: 'ro-' + j.id, title: j.position, company: j.company, location: j.location || 'Remoto', remote: true, source: 'RemoteOK', url: j.url, posted: postedDate(j.date), description: cleanText(j.description), job_type: '' }));
  },
  himalayas: async () => {
    const d = await fetchJson('https://himalayas.app/jobs/api?limit=100');
    return (d.jobs || []).map(j => ({ id: 'hm-' + (j.guid || j.applicationLink), title: j.title, company: j.companyName, location: (j.locationRestrictions || []).join(', ') || 'Remoto', remote: true, source: 'Himalayas', url: j.applicationLink, posted: postedDate(j.pubDate), description: cleanText(j.description), job_type: j.employmentType || '' }));
  },
  wwr: async () => {
    const xml = await fetchText('https://weworkremotely.com/remote-jobs.rss');
    const items = xml.split('<item>').slice(1);
    return items.map(it => {
      const pick = (tag) => { const m = it.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>')); return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : ''; };
      const rawTitle = cleanText(pick('title'));
      const sep = rawTitle.indexOf(':');
      return { id: 'wwr-' + pick('link'), title: sep > 0 ? rawTitle.slice(sep + 1).trim() : rawTitle, company: sep > 0 ? rawTitle.slice(0, sep).trim() : 'We Work Remotely', location: cleanText(pick('region')) || 'Remoto', remote: true, source: 'We Work Remotely', url: pick('link'), posted: postedDate(pick('pubDate')), description: cleanText(pick('description')), job_type: cleanText(pick('type')) };
    }).filter(j => j.title && j.url);
  },
  githubvagas: async () => {
    const all = [];
    for (const repo of GITHUB_VAGAS_REPOS) {
      try {
        const issues = await fetchJson('https://api.github.com/repos/' + repo + '/issues?state=open&per_page=30&sort=created&direction=desc', { Accept: 'application/vnd.github+json' });
        for (const i of (Array.isArray(issues) ? issues : [])) {
          if (i.pull_request) continue;
          const locMatch = i.title.match(/^\[([^\]]+)\]/);
          all.push({ id: 'gh-' + repo + '-' + i.number, title: i.title.replace(/^\[[^\]]+\]\s*/, ''), company: repo.split('/')[0], location: locMatch ? locMatch[1] : 'Brasil', remote: /remoto|remote/i.test(i.title), source: 'GitHub ' + repo, url: i.html_url, posted: postedDate(i.created_at), description: cleanText(i.body), job_type: '' });
        }
      } catch (e) { /* um repo fora não derruba os outros */ }
    }
    return all;
  },
};
async function aggregateJobs(q) {
  const counts = {};
  const results = await Promise.all(Object.entries(JOB_SOURCES).map(async ([name, fn]) => {
    const key = name + ':' + q.toLowerCase();
    const hit = JOBS_CACHE.get(key);
    if (hit && Date.now() - hit.at < JOBS_TTL_MS) { counts[name] = hit.jobs.length; return hit.jobs; }
    try {
      const jobs = await fn(q);
      JOBS_CACHE.set(key, { at: Date.now(), jobs });
      counts[name] = jobs.length;
      return jobs;
    } catch (e) {
      counts[name] = 0;
      return hit ? hit.jobs : []; // fonte fora do ar: usa cache velho se tiver
    }
  }));
  const seen = new Set();
  const jobs = [];
  for (const list of results) for (const j of list) {
    const k = (j.title + '|' + j.company).toLowerCase();
    if (seen.has(k) || !j.title) continue;
    seen.add(k); jobs.push(j);
  }
  return { jobs, sources: counts };
}
app.get('/api/jobs', async (req, res) => {
  const q = String(req.query.q || 'developer').slice(0, 80);
  try {
    const { jobs, sources } = await aggregateJobs(q);
    res.json({ ok: true, q, total: jobs.length, sources, jobs });
  } catch (e) {
    res.status(502).json({ ok: false, error: 'falha ao agregar vagas' });
  }
});

// ---------- Currículo reescrito por IA (opcional, v5.8) ----------
// Só funciona se o dono configurar no server/.env (nunca no front/chat):
//   AI_API_KEY=...            (chave do provedor)
//   AI_BASE_URL=https://api.openai.com/v1   (opcional, qualquer API compatível)
//   AI_MODEL=gpt-4o-mini      (opcional)
// Sem chave, responde 501 e o front mantém a adaptação por palavras-chave.
app.post('/api/tailor', async (req, res) => {
  const apiKey = process.env.AI_API_KEY || '';
  if (!apiKey) return res.status(501).json({ ok: false, error: 'ai_not_configured' });
  const { profile, job } = req.body || {};
  if (!profile || !job) return res.status(400).json({ ok: false, error: 'profile e job são obrigatórios' });
  const base = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.AI_MODEL || 'gpt-4o-mini';
  const prompt = [
    'Reescreva o resumo profissional e os destaques das experiências do candidato para a vaga abaixo.',
    'REGRAS: use SOMENTE fatos do perfil; nunca invente experiência, ferramenta, número ou credencial;',
    'destaque o que combina com a vaga; linguagem direta; responda em JSON {"summary":"...","highlights":["...","..."]} no idioma da vaga.',
    '', 'PERFIL:', JSON.stringify({ title: profile.title, summary: profile.summary, experience: profile.experience, skills: profile.skills }).slice(0, 6000),
    '', 'VAGA:', JSON.stringify({ title: job.title, company: job.company, description: String(job.description || '').slice(0, 4000) }),
  ].join('\n');
  try {
    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.4 }),
    });
    if (!r.ok) return res.status(502).json({ ok: false, error: 'provedor de IA respondeu ' + r.status });
    const data = await r.json();
    const text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return res.status(502).json({ ok: false, error: 'IA não devolveu JSON' });
    const parsed = JSON.parse(jsonMatch[0]);
    return res.json({ ok: true, summary: String(parsed.summary || ''), highlights: Array.isArray(parsed.highlights) ? parsed.highlights.map(String).slice(0, 8) : [] });
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'falha ao falar com o provedor de IA' });
  }
});

// SEM guarda "require.main === module": a hospedagem Node da Hostinger
// carrega o arquivo como módulo e o listen() nunca era chamado (503 em
// 13/12/2026, log: "App did not call listen() within 3 seconds").
app.listen(PORT, () => console.log(`EmpregaMatch em http://localhost:${PORT} — servindo ${STATIC_ROOT}`));
module.exports = { app, aggregateJobs, cleanText, postedDate };

