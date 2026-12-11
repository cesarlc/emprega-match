// EmpregaMatch v4 — Preenchimento automático do perfil
// Objetivo: o usuário digitar o mínimo possível.
// Como o LinkedIn bloqueia leitura direta do perfil público (não há API
// pública e a página exige login / bloqueia raspagem), o fluxo automático é:
//   1. LinkedIn → perfil → Mais → Salvar como PDF (ou o PDF do currículo), OU
//   2. copiar o texto do perfil do LinkedIn e colar no campo de texto.
//   3. Enviar o PDF aqui ou clicar em "Preencher automaticamente".
// O parser abaixo lê esse texto e preenche nome, título, e-mail, telefone,
// localização, resumo, experiências, habilidades, formação e links —
// sem digitar campo por campo. O que não for encontrado fica em branco
// para revisão, nada é inventado.
const AGILE_SKILLS = [
  'scrum','kanban','safe','lean','bdd','tdd','jira','confluence','azure devops',
  'power bi','looker studio','n8n','apis rest','api rest','oracle','mysql',
  'postgresql','sql','cycle time','lead time','throughput','velocity','burndown',
  'burnup','sprint','okrs','okr','kpis','kpi','change management','coaching',
  'facilitação','liderança servidora','product owner','scrum master','agile coach',
  'data lake','databricks','cloud','ia','inteligência artificial','devops','ci/cd',
  'docker','aws','azure','gcp','git','github','java','delphi','python','javascript',
  'typescript','react','node.js','node','html','css','figma'
];
const SECTION_HEADERS = /^(resumo|summary|sobre|about|perfil|objetivo|experi[eê]ncia|experience|habilidades|skills|compet[eê]ncias|forma[çc][aã]o|educa[çc][aã]o|education|projetos|projects|contato|contact|certifica[çc][õo]es|idiomas|languages)\b/i;

function _lines(text) {
  // Remove caracteres invisíveis do PDF (espaço de largura zero após "•") que sujavam os textos.
  return (text || '').replace(/\r/g, '').replace(/[\u200B\uFEFF]/g, '').split('\n').map(s => s.trim()).filter(Boolean);
}
function _section(text, startRe, stopRe) {
  const lines = _lines(text);
  const start = lines.findIndex(l => startRe.test(l));
  if (start < 0) return '';
  let out = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (stopRe && stopRe.test(lines[i]) && i > start + 1) break;
    out.push(lines[i]);
  }
  return out.join('\n').trim();
}
function _formatPhone(digits) {
  const d = (digits || '').replace(/\D/g, '');
  const n = d.startsWith('55') && d.length > 11 ? d.slice(2) : d;
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return digits;
}

// Extrai os campos do texto do currículo / do LinkedIn (PDF ou texto colado).
function parseProfileText(text) {
  const raw = text || '';
  const lines = _lines(raw);
  const filled = {};
  const missing = [];
  const emailMatch = raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (emailMatch) filled.email = emailMatch[0].toLowerCase();
  const phoneMatch = raw.match(/(?:\+?55\s*)?\(?\d{2}\)?[\s.-]*9?\d{4}[-.\s]?\d{4}/);
  if (phoneMatch) filled.phone = _formatPhone(phoneMatch[0]);
  const locMatch = raw.match(/([A-ZÀ-Ú][A-Za-zÀ-ú]+(?:\s+[A-ZÀ-Ú][A-Za-zÀ-ú]+)*)\s*[-–—,]\s*(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/);
  if (locMatch) filled.location = locMatch[0].replace(/\s+/g, ' ').trim();
  const liMatch = raw.match(/linkedin\.com\/in\/[A-Za-z0-9\-_%]+/i);
  if (liMatch) filled.linkedin = 'https://www.' + liMatch[0];
  const ghMatch = raw.match(/github\.com\/[A-Za-z0-9\-_]+/i);
  if (ghMatch) filled.links = 'https://' + ghMatch[0];

  // Nome: primeira linha com cara de nome de pessoa (2-4 palavras, sem seção, sem @, sem dígitos).
  // Vale também nome TODO EM MAIÚSCULAS (formato comum de currículo/PDF do LinkedIn),
  // normalizado para "Nome Sobrenome" — antes o parser ignorava e pegava a 2ª linha do título.
  const stopName = /^(resumo|summary|sobre|about|perfil|objetivo|experi|habilidades|skills|forma|educa|contato|curriculo|currículo|vaga|http|www\.|\(\d|\+55)/i;
  const titleCase = s => s.split(/\s+/).map(w => w.length > 2 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w).join(' ');
  for (const l of lines.slice(0, 6)) {
    if (stopName.test(l) || l.includes('@') || l.includes('|') || /\d/.test(l) || l.length > 55) continue;
    if (/^[A-ZÀ-Ú][a-zà-ú]+(\s+[A-ZÀ-Ú][a-zà-ú]+){1,3}$/.test(l)) { filled.name = l; break; }
    if (/^[A-ZÀ-Ú]{2,}(\s+[A-ZÀ-Ú]{2,}){1,3}$/.test(l)) { filled.name = titleCase(l); break; }
  }
  // Título: linha(s) logo após o nome, com cargo ou " | ", ou a headline do LinkedIn.
  // O título pode quebrar em 2 linhas no PDF ("... | Especialista em\nTransformação Ágil"),
  // então junta até 2 linhas seguidas que parecem headline, parando em seção/contato.
  if (filled.name) {
    const idx = lines.findIndex(l => l === filled.name || titleCase(l) === filled.name);
    const titleParts = [];
    for (const l of lines.slice(idx + 1, idx + 5)) {
      if (!l || l.includes('@') || /\(\d{2}\)/.test(l) || SECTION_HEADERS.test(l) || (locMatch && l === locMatch[0])) break;
      if (l.length > 140) break;
      titleParts.push(l);
      if (!l.includes('|') && titleParts.length >= 1 && /[.!?]$/.test(l)) break;
      if (titleParts.length >= 2) break;
      if (!l.includes('|') && titleParts.length >= 1) break;
    }
    if (titleParts.length) filled.title = titleParts.join(' ').replace(/\s+/g, ' ').trim();
  }
  // Resumo: seção Resumo/Sobre, ou o primeiro parágrafo longo após o título.
  const summarySec = _section(raw, /^(resumo|summary|sobre|about|perfil profissional)\b/i, SECTION_HEADERS);
  if (summarySec) filled.summary = summarySec.slice(0, 1200);
  if (!filled.summary) {
    const para = lines.find(l => l.length > 120 && !SECTION_HEADERS.test(l));
    if (para) filled.summary = para.slice(0, 1200);
  }
  // Experiências: linhas "Cargo | Empresa | Período | conquistas" (formato do app).
  // Só vale o que está na seção Experiência (se ela existir) — o título do
  // perfil também tem " | " e não é experiência.
  const expIdx = lines.findIndex(l => /^(experi[eê]ncia|experience)\b/i.test(l));
  const expPool = expIdx >= 0 ? lines.slice(expIdx + 1) : lines;
  const expLines = expPool.filter(l => (l.match(/\|/g) || []).length >= 2 && l.length > 15 && l.length < 300 && l !== filled.title);
  let experience = [...expLines];
  // Formato comum de currículo real (ex.: PDF do LinkedIn): "Cargo | Empresa"
  // numa linha, "Mês Ano – Mês Ano • Cidade, UF" na seguinte e bullets de
  // conquistas embaixo. Junta os 3 em "Cargo | Empresa | Período | conquista".
  if (!experience.length) {
    const periodRe = /^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez|january|february|march|april|may|june|july|august|september|october|november|december|\d{4})\b/i;
    for (let i = 0; i < expPool.length; i++) {
      const l = expPool[i];
      if ((l.match(/\|/g) || []).length !== 1 || l.length < 5 || l.length > 120 || l === filled.title) continue;
      const [role, company] = l.split('|').map(s => s.trim());
      if (!role || !company || /\d/.test(role)) continue;
      let period = '', achievement = '';
      const next = expPool[i + 1] || '';
      if (periodRe.test(next) && (/\d{4}|presente|present/i.test(next))) period = next.replace(/•/g, '|').trim();
      for (let j = i + 1; j < Math.min(expPool.length, i + 6); j++) {
        const b = expPool[j];
        if (/^•/.test(b)) { achievement = b.replace(/^•\s*/, '').trim(); break; }
        if ((b.match(/\|/g) || []).length === 1 && j > i + 1) break; // próxima experiência
      }
      experience.push([role, company, period, achievement].filter(Boolean).join(' | '));
      if (experience.length >= 8) break;
    }
  }
  if (!experience.length) {
    const expSec = _section(raw, /^(experi[eê]ncia|experience)\b/i, /^(habilidades|skills|forma[çc][aã]o|educa[çc][aã]o|projetos|certifica)/i);
    if (expSec) experience = _lines(expSec).filter(l => l.length > 10 && l.length < 300).slice(0, 8);
  }
  if (experience.length) filled.experience = experience.slice(0, 8);
  // Habilidades: seção própria + varredura por termos conhecidos no texto todo.
  const skillSec = _section(raw, /^(habilidades|skills|compet[eê]ncias)\b/i, SECTION_HEADERS);
  const found = new Map(); // chave minúscula -> primeira grafia encontrada (sem duplicar Scrum/scrum)
  const addSkill = s => { const k = s.trim().toLowerCase(); if (k.length > 1 && k.length < 40 && !found.has(k)) found.set(k, s.trim()); };
  // A seção de competências de um PDF real vem com títulos de coluna e ícones
  // ("🔹 Gestão & Liderança", "IA & Automação", "Ágil") — isso não é habilidade.
  // Da seção, só vale o que é termo conhecido ou frase curta sem "&"/ícone.
  const knownSkill = s => {
    const k = s.trim().toLowerCase();
    return AGILE_SKILLS.includes(k) || (typeof SKILLS !== 'undefined' && SKILLS.includes(k));
  };
  if (skillSec) skillSec.split(/[,;•\n|]/).forEach(tok => {
    const t = tok.trim();
    if (!t || /🔹|◆|★/.test(t) || t.includes('&')) return;
    const words = t.split(/\s+/).length;
    if (knownSkill(t) || (words >= 2 && words <= 3)) addSkill(t);
  });
  const low = raw.toLowerCase();
  AGILE_SKILLS.forEach(s => { if (low.includes(s)) addSkill(s); });
  const baseSkills = (typeof SKILLS !== 'undefined' ? SKILLS : []);
  baseSkills.forEach(s => { if (low.includes(s)) addSkill(s); });
  if (found.size) filled.skills = [...found.values()].slice(0, 25);
  // Formação: seção Formação/Educação (sem links/URLs).
  const eduSec = _section(raw, /^(forma[çc][aã]o|educa[çc][aã]o|education)\b/i, SECTION_HEADERS);
  if (eduSec) filled.education = _lines(eduSec).filter(l => !/https?:\/\//.test(l) && !l.includes('linkedin.com') && !l.includes('github.com')).slice(0, 2).join(' — ');
  if (!filled.education) {
    const eduLine = lines.find(l => /^(gradua|bacharel|ciência|engenharia|análise|tecnólogo|mba|pós)/i.test(l));
    if (eduLine) filled.education = eduLine;
  }
  ['name', 'title', 'email', 'phone', 'location', 'summary', 'experience', 'skills', 'education', 'links', 'linkedin'].forEach(k => {
    if (!filled[k] || (Array.isArray(filled[k]) && !filled[k].length)) missing.push(k);
  });
  return { filled, missing, rawText: raw.slice(0, 12000) };
}
window.parseProfileText = parseProfileText;

// Preenche o formulário com o que o parser encontrou e salva o perfil.
// Só sobrescreve um campo quando o texto trouxe valor para ele —
// o que não foi encontrado fica como estava, para você revisar.
window.autoFillFromText = function (text, sourceLabel) {
  const { filled, missing } = parseProfileText(text);
  const set = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
  set('fName', filled.name);
  set('fTitle', filled.title);
  set('fEmail', filled.email);
  set('fPhone', filled.phone);
  set('fLocation', filled.location);
  set('fSummary', filled.summary);
  if (filled.experience) set('fExperience', filled.experience.join('\n'));
  if (filled.skills) set('fSkills', filled.skills.join(', '));
  set('fEducation', filled.education);
  set('fLinks', filled.links);
  set('linkedinUrl', filled.linkedin);
  const resumeEl = document.getElementById('resumeText');
  if (resumeEl && !resumeEl.value) resumeEl.value = (text || '').slice(0, 12000);
  const labels = { name: 'Nome', title: 'Título', email: 'E-mail', phone: 'Telefone', location: 'Localização', summary: 'Resumo', experience: 'Experiências', skills: 'Habilidades', education: 'Formação', links: 'Links', linkedin: 'LinkedIn' };
  const got = Object.keys(filled).map(k => labels[k]).join(', ');
  const status = document.getElementById('autofillStatus');
  const msg = `Preenchimento automático (${sourceLabel || 'texto/PDF'}): ${got ? 'preenchido — ' + got + '. ' : 'não encontrei campos no texto. '}${missing.length ? 'Faltando revisar: ' + missing.map(k => labels[k]).join(', ') + '.' : 'Todos os campos encontrados.'}`;
  if (status) status.textContent = msg;
  const profileStatus = document.getElementById('profileStatus');
  if (profileStatus) profileStatus.textContent = msg;
  // Salva de uma vez, para você não precisar clicar em Salvar — revise abaixo e ajuste só o que faltar.
  if (Object.keys(filled).length) {
    const btn = document.getElementById('saveProfileBtn');
    if (btn) btn.click();
  }
  return { filled, missing };
};
window.autoFillFromResumeText = function () {
  const text = document.getElementById('resumeText')?.value || '';
  if (!text.trim()) { alert('Cole o texto do perfil do LinkedIn ou do currículo no campo ao lado e clique novamente.'); return; }
  autoFillFromText(text, 'texto colado');
};
document.getElementById('autoFillTextBtn')?.addEventListener('click', autoFillFromResumeText);
document.getElementById('openLinkedInExportBtn')?.addEventListener('click', () => {
  const url = (document.getElementById('linkedinUrl')?.value || '').trim() || 'https://www.linkedin.com/in/';
  window.open(url, '_blank');
  alert('No LinkedIn, no seu perfil, clique em "Mais" → "Salvar como PDF". Depois volte aqui e envie esse PDF no campo de importação — o perfil é preenchido sozinho.');
});
