// EmpregaMatch — PWA 100% client-side. Dados ficam em localStorage.
// Fontes ao vivo sem chave: Arbeitnow + Remotive. LinkedIn/Indeed/Gupy bloqueiam raspagem — por isso há importação manual + links oficiais.
// Migração VagaMatch → EmpregaMatch (v4): quem já usava o app com o nome antigo
// mantém perfil, vagas, currículos e candidaturas — as chaves antigas
// 'vagamatch_*' são copiadas para 'empregamatch_*' na primeira abertura.
(function migrateVagaMatchKeys(){
  try{
    ['profile','jobs','tailored','apps','accounts','oauth','users','session','cookies','batch'].forEach(k=>{
      const oldK='vagamatch_'+k, newK='empregamatch_'+k;
      if(localStorage.getItem(newK)===null && localStorage.getItem(oldK)!==null) localStorage.setItem(newK, localStorage.getItem(oldK));
    });
  }catch(e){ /* localStorage indisponível — o app segue sem dados salvos */ }
})();
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const store = {
  get(k, d){ try{ return JSON.parse(localStorage.getItem(k)) ?? d }catch{ return d } },
  set(k, v){ localStorage.setItem(k, JSON.stringify(v)) }
};
let profile = store.get('empregamatch_profile', null);
let jobs = store.get('empregamatch_jobs', []);
let tailored = store.get('empregamatch_tailored', []);
let currentTailored = null;

const SKILLS = ["javascript","typescript","react","react native","node.js","node","python","java","c#","go","golang","php","ruby","aws","azure","gcp","google cloud","docker","kubernetes","sql","postgresql","mysql","mongodb","redis","git","github","gitlab","ci/cd","devops","terraform","linux","html","css","tailwind","next.js","vue","angular","graphql","rest","api rest","microserviços","microservices","agile","scrum","kanban","figma","jest","cypress","playwright","testing","tdd","machine learning","ia","inteligência artificial","llm","firebase","supabase","prisma","django","flask","spring","laravel","flutter","kotlin","swift","excel","power bi","inglês","english","liderança","comunicação"];
const SAMPLE_JOBS = [
  {id:'s1', title:'Desenvolvedor Full-Stack React + Node (Pleno)', company:'Startup de SaaS — São Paulo / Remoto', location:'São Paulo, SP — Remoto', remote:true, source:'Exemplo BR', url:'https://www.linkedin.com/jobs/search/?keywords=Desenvolvedor%20Full-Stack', posted:'Exemplo', description:'Buscamos dev Full-Stack com React, TypeScript, Node.js, PostgreSQL, AWS e Docker. Experiência com APIs REST, testes com Jest e CI/CD. Diferencial: Next.js e microserviços. Regime remoto, salário a combinar.'},
  {id:'s2', title:'Desenvolvedor Front-End React', company:'E-commerce — Remoto', location:'Remoto — Brasil', remote:true, source:'Exemplo BR', url:'https://www.gupy.io/', posted:'Exemplo', description:'Vaga Front-End React com TypeScript, Tailwind, Next.js, testes com Cypress e consumo de APIs REST e GraphQL. Desejável Figma e experiência com performance web.'},
  {id:'s3', title:'Desenvolvedor Back-End Python', company:'Fintech — São Paulo / Híbrido', location:'São Paulo, SP — Híbrido', remote:false, source:'Exemplo BR', url:'https://www.infojobs.com.br/', posted:'Exemplo', description:'Back-End Python com Django ou Flask, PostgreSQL, Docker, AWS, testes automatizados e metodologias ágeis Scrum. Experiência com microsserviços e filas é diferencial.'},
  {id:'s4', title:'Desenvolvedor Mobile Flutter', company:'App de delivery — Remoto', location:'Remoto — Brasil', remote:true, source:'Exemplo BR', url:'https://www.catho.com.br/', posted:'Exemplo', description:'Flutter, Dart, Firebase, Git, consumo de APIs REST, publicação em lojas. Diferencial: React Native e testes.'}
];

// ---------- Tabs ----------
$$('.tab').forEach(b=>b.addEventListener('click',()=>{
  $$('.tab').forEach(x=>x.classList.remove('active')); b.classList.add('active');
  $$('.panel').forEach(p=>p.classList.remove('active'));
  document.getElementById('tab-'+b.dataset.tab).classList.add('active');
}));

// ---------- PWA install + SW ----------
let deferredPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault(); deferredPrompt=e; $('#installBtn').hidden=false;});
$('#installBtn').addEventListener('click',async()=>{ if(!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt=null; $('#installBtn').hidden=true; });
if('serviceWorker' in navigator){ window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{})); }

// ---------- Perfil ----------
function fillProfileForm(p){
  if(!p) return;
  $('#fName').value=p.name||''; $('#fTitle').value=p.title||''; $('#fEmail').value=p.email||''; $('#fPhone').value=p.phone||'';
  $('#fLocation').value=p.location||''; $('#fSummary').value=p.summary||''; $('#fExperience').value=(p.experience||[]).join('\n');
  $('#fSkills').value=(p.skills||[]).join(', '); $('#fEducation').value=p.education||''; $('#fLinks').value=p.links||'';
  $('#resumeText').value=p.rawText||''; $('#linkedinUrl').value=p.linkedin||'';
}
function readProfileForm(){
  return { name:$('#fName').value.trim(), title:$('#fTitle').value.trim(), email:$('#fEmail').value.trim(), phone:$('#fPhone').value.trim(), location:$('#fLocation').value.trim(), summary:$('#fSummary').value.trim(), experience:$('#fExperience').value.split('\n').map(s=>s.trim()).filter(Boolean), skills:$('#fSkills').value.split(',').map(s=>s.trim()).filter(Boolean), education:$('#fEducation').value.trim(), links:$('#fLinks').value.trim(), rawText:$('#resumeText').value.trim(), linkedin:$('#linkedinUrl').value.trim(), updatedAt:new Date().toISOString() };
}
$('#saveProfileBtn').addEventListener('click',()=>{
  profile=readProfileForm(); store.set('empregamatch_profile',profile);
  $('#profileStatus').textContent='Perfil salvo no seu navegador. Agora busque uma vaga na aba 2.';
});
$('#clearProfileBtn').addEventListener('click',()=>{ if(confirm('Limpar perfil salvo?')){ profile=null; localStorage.removeItem('empregamatch_profile'); location.reload(); }});
$('#loadSampleBtn').addEventListener('click',()=>{
  const sample={name:'Cesar — Desenvolvedor de Software', title:'Desenvolvedor Full-Stack | React • Node • Python', email:'cesar@email.com', phone:'(11) 99999-9999', location:'São Paulo, SP — remoto / híbrido', summary:'Desenvolvedor full-stack com experiência em produtos SaaS, APIs REST e front-end em React. Foco em entregar produto rápido, com testes e boa experiência do usuário.', experience:['Desenvolvedor Full-Stack | Startup SaaS | 2023–2026 | Construí dashboards em React + Node e reduzi tempo de carregamento em 35%','Desenvolvedor Front-End | Agência digital | 2021–2023 | Entreguei 12 sites e landing pages em React e Next.js com foco em conversão','Freelancer — Empreendedor | 2020–2021 | Criei MVPs para clientes, do levantamento de requisitos ao deploy na AWS'], skills:['JavaScript','TypeScript','React','Next.js','Node.js','Python','PostgreSQL','AWS','Docker','Git','Jest','REST'], education:'Ciência da Computação — Universidade X, 2020', links:'github.com/cesar-dev — cesar.dev', rawText:'Cesar, Desenvolvedor Full-Stack, React, Node, Python, AWS, Docker.', linkedin:''};
  profile=sample; store.set('empregamatch_profile',sample); fillProfileForm(sample);
  $('#profileStatus').textContent='Exemplo carregado. Edite com seus dados reais e clique em Salvar perfil.';
});

// PDF — pdf.js via CDN
if(window.pdfjsLib){ pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; }
async function extractPdf(file){
  $('#pdfStatus').textContent='Lendo PDF...';
  try{
    const buf=await file.arrayBuffer();
    const pdf=await pdfjsLib.getDocument({data:buf}).promise;
    let text='';
    for(let i=1;i<=pdf.numPages;i++){ const page=await pdf.getPage(i); const c=await page.getTextContent(); text+=c.items.map(it=>it.str).join(' ')+'\n'; }
    $('#resumeText').value=text.slice(0,12000);
    $('#pdfStatus').textContent=`PDF lido: ${pdf.numPages} página(s), ${text.length} caracteres. Preenchendo o perfil automaticamente...`;
    // Preenchimento automático (autofill.js): nome, título, e-mail, telefone,
    // localização, resumo, experiências, habilidades e formação — sem digitar.
    if(typeof autoFillFromText==='function') autoFillFromText(text, 'PDF');
    else $('#pdfStatus').textContent=`PDF lido: ${pdf.numPages} página(s). Revise e clique em Salvar perfil.`;
  }catch(e){ $('#pdfStatus').textContent='Não consegui ler este PDF. Tente colar o texto manualmente no campo ao lado.'; }
}
$('#pdfInput').addEventListener('change',e=>{ if(e.target.files[0]) extractPdf(e.target.files[0]); });
const drop=$('#pdfDrop');
drop.addEventListener('dragover',e=>{e.preventDefault(); drop.style.background='#ccfbf1';});
drop.addEventListener('drop',e=>{e.preventDefault(); drop.style.background=''; const f=e.dataTransfer.files[0]; if(f) extractPdf(f);});
drop.addEventListener('click',()=>$('#pdfInput').click());

// Backup / restore
$('#exportDataBtn').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify({profile,jobs,tailored},null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='empregamatch-backup.json'; a.click();
});
$('#importDataInput').addEventListener('change',async e=>{
  const f=e.target.files[0]; if(!f) return;
  const data=JSON.parse(await f.text());
  if(data.profile){profile=data.profile; store.set('empregamatch_profile',profile); fillProfileForm(profile);}
  if(data.jobs){jobs=data.jobs; store.set('empregamatch_jobs',jobs); renderJobs();}
  if(data.tailored){tailored=data.tailored; store.set('empregamatch_tailored',tailored); renderTailored();}
  alert('Backup restaurado.');
});

// ---------- Busca de vagas ----------
function normalizeArbeitnow(d){
  return (d.data||[]).map(j=>({id:'an-'+j.slug, title:j.title, company:j.company_name, location:j.location||'Remoto', remote:/remote/i.test(j.location||'')||/remote/i.test(j.job_types||''), source:'Arbeitnow', url:j.url, posted:j.created_at?new Date(j.created_at).toLocaleDateString('pt-BR'):'', description:(j.description||'').replace(/<[^>]+>/g,' ').slice(0,2000)}));
}
function normalizeRemotive(d){
  return (d.jobs||[]).map(j=>({id:'rm-'+j.id, title:j.title, company:j.company_name, location:j.candidate_required_location||'Remoto', remote:true, source:'Remotive', url:j.url, posted:j.publication_date?new Date(j.publication_date).toLocaleDateString('pt-BR'):'', description:(j.description||'').replace(/<[^>]+>/g,' ').slice(0,2000)}));
}
async function searchJobs(){
  const q=($('#qTitle').value||'developer').trim();
  const loc=$('#qLocation').value.trim();
  const remote=$('#qRemote').value;
  const src=$('#qSource').value;
  $('#searchStatus').textContent='Buscando...';
  let results=[];
  const tryFetch=async(url,fn)=>{ try{ const r=await fetch(url); if(!r.ok) throw 0; return fn(await r.json()); }catch{ return []; } };
  if(src==='all'||src==='arbeitnow') results=results.concat(await tryFetch(`https://www.arbeitnow.com/api/job-board-api?search=${encodeURIComponent(q)}`,normalizeArbeitnow));
  if(src==='all'||src==='remotive') results=results.concat(await tryFetch(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(q)}&limit=20`,normalizeRemotive));
  // filtro local
  if(loc) results=results.filter(j=>(j.location+' '+j.title).toLowerCase().includes(loc.toLowerCase()));
  if(remote==='remote') results=results.filter(j=>j.remote);
  if(remote==='onsite') results=results.filter(j=>!j.remote);
  // exemplos BR sempre como complemento, para o demo funcionar offline
  const samples=SAMPLE_JOBS.filter(j=>!q || (j.title+' '+j.description).toLowerCase().includes(q.toLowerCase().split(' ')[0]) || q.toLowerCase().includes('desenvolvedor') || q.toLowerCase().includes('developer'));
  if(src==='sample'){ results=samples; }
  else { results=[...results, ...samples.filter(s=>!results.some(r=>r.title===s.title))]; }
  jobs=results.slice(0,30); store.set('empregamatch_jobs',jobs);
  $('#searchStatus').textContent=results.length?`${results.length} vagas encontradas. Fontes ao vivo podem falhar por CORS/offline — nesse caso os exemplos entram para você testar o gerador de currículo.`:'Nenhuma vaga encontrada. Tente um termo mais amplo, como “developer” ou “React”.';
  renderJobs();
}
$('#searchBtn').addEventListener('click',searchJobs);
$('#openSitesBtn').addEventListener('click',()=>{
  const q=encodeURIComponent($('#qTitle').value||'Desenvolvedor');
  window.open(`https://www.linkedin.com/jobs/search/?keywords=${q}`,'_blank');
  window.open(`https://www.indeed.com.br/jobs?q=${q}`,'_blank');
  window.open(`https://www.gupy.io/candidatos/vagas?q=${q}`,'_blank');
});
$('#addManualBtn').addEventListener('click',()=>{
  const t=$('#mTitle').value.trim(); if(!t){ alert('Informe ao menos o título da vaga.'); return; }
  const job={id:'manual-'+Date.now(), title:t, company:$('#mCompany').value.trim()||'Empresa não informada', location:'—', remote:false, source:'Manual (colada por você)', url:$('#mUrl').value.trim()||'', posted:'Hoje', description:$('#mDesc').value.trim()};
  jobs=[job,...jobs]; store.set('empregamatch_jobs',jobs); renderJobs();
  $('#mTitle').value=''; $('#mCompany').value=''; $('#mUrl').value=''; $('#mDesc').value='';
  document.getElementById('resultsTitle').scrollIntoView({behavior:'smooth'});
});

function esc(s){ return (s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function renderJobs(){
  const el=$('#jobsList');
  if(!jobs.length){ el.innerHTML='<p class="muted">Nenhuma vaga ainda. Busque acima ou cole uma vaga manualmente.</p>'; return; }
  el.innerHTML=jobs.map(j=>{
    const t=tailored.find(x=>x.jobId===j.id);
    const checked=(typeof batchSelected!=='undefined' && batchSelected.has(j.id))?'checked':'';
    return `
    <article class="job">
      <label class="batch-select"><input type="checkbox" ${checked} onchange="toggleBatchSelect('${j.id}', this.checked)"> Selecionar para o lote</label>
      <h3>${esc(j.title)}</h3>
      <div class="muted">${esc(j.company)} • ${esc(j.location)} • ${esc(j.source)} ${j.posted?('• '+esc(j.posted)):''}</div>
      ${t?`<div class="muted"><span class="material-symbols-rounded">check_circle</span> Currículo próprio desta vaga gerado — Nota ATS <b>${t.score}%</b> • ${esc(t.createdAt)}</div>`:''}
      <p>${esc((j.description||'').slice(0,300))}${(j.description||'').length>300?'…':''}</p>
      <div class="row">
        <button class="btn primary" onclick="tailorFor('${j.id}')"><span class="material-symbols-rounded">auto_awesome</span> Gerar currículo sob medida</button>
        <button class="btn" onclick="applyAssisted('${j.id}')"><span class="material-symbols-rounded">rocket_launch</span> Candidatar-se (assistido)</button>
        ${j.url?`<a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">Abrir vaga original ↗</a>`:''}
        <button class="btn" onclick="copyJob('${j.id}')">Copiar descrição</button>
      </div>
    </article>`;
  }).join('');
  if(typeof updateBatchUI==='function') updateBatchUI();
}
window.copyJob=id=>{ const j=jobs.find(x=>x.id===id); if(j) navigator.clipboard.writeText(`${j.title} — ${j.company}\n${j.url}\n\n${j.description}`); };

// ---------- Motor de adaptação ----------
function extractKeywords(text){
  const low=(text||'').toLowerCase();
  return SKILLS.filter(s=>low.includes(s));
}
function atsScore(job){
  if(!profile) return {score:0, matched:[], missing:[]};
  const jobKeys=extractKeywords(job.description+' '+job.title);
  const profText=((profile.skills||[]).join(' ')+' '+(profile.rawText||'')+' '+(profile.experience||[]).join(' ')+' '+(profile.summary||'')).toLowerCase();
  const matched=jobKeys.filter(k=>profText.includes(k));
  const missing=jobKeys.filter(k=>!profText.includes(k));
  const score=jobKeys.length?Math.round(matched.length/jobKeys.length*100):50;
  return {score, matched, missing, jobKeys};
}
// Gera UM currículo sob medida para UMA vaga específica — nunca um currículo
// genérico reutilizado para todas. Cada chamada cruza as palavras-chave
// daquela vaga com o perfil, reordena as experiências e reescreve o resumo
// só para ela. Usado pelo botão individual e pelo modo lote (batch.js).
function buildTailoredForJob(job){
  const {score, matched, missing, jobKeys}=atsScore(job);
  const topSkills=matched.slice(0,6);
  const summary=`${profile.title||'Profissional'} com experiência em ${topSkills.join(', ')||'desenvolvimento de software'}, buscando a vaga de ${job.title} na ${job.company}. ${profile.summary||''}`.slice(0,600);
  // reordena experiências: as que contêm palavras da vaga primeiro
  const jobLow=(job.description+' '+job.title).toLowerCase();
  const exp=[...(profile.experience||[])].sort((a,b)=>{
    const sa=SKILLS.filter(s=>a.toLowerCase().includes(s) && jobLow.includes(s)).length;
    const sb=SKILLS.filter(s=>b.toLowerCase().includes(s) && jobLow.includes(s)).length;
    return sb-sa;
  });
  return {id:'t-'+Date.now()+'-'+job.id, jobId:job.id, jobTitle:job.title, company:job.company, url:job.url, score, matched, missing, jobKeys, summary, experience:exp, createdAt:new Date().toLocaleString('pt-BR')};
}
window.buildTailoredForJob=buildTailoredForJob;
function buildCoverLetter(t){
  const p=profile;
  return `Olá, equipe ${t.company},

Meu nome é ${p.name||''} e estou me candidatando à vaga de ${t.jobTitle}.
${t.summary}

Minhas experiências mais relevantes para esta vaga incluem: ${(t.experience[0]||'').slice(0,200)}
Tenho domínio em ${t.matched.slice(0,5).join(', ')||'desenvolvimento de software'} e estou pronto(a) para contribuir desde a primeira semana.

Obrigado(a) pela consideração.
${p.name||''} — ${p.email||''} — ${p.phone||''}`;
}
window.buildCoverLetter=buildCoverLetter;
// Texto completo do currículo sob medida DESTA vaga (para copiar na candidatura assistida).
window.tailoredCopyText=function(jobId){
  const job=jobs.find(x=>x.id===jobId);
  const t=tailored.find(x=>x.jobId===jobId);
  if(!job) return '';
  if(!t) return `Vaga: ${job.title} — ${job.company}`;
  return `Currículo sob medida — ${t.jobTitle} (${t.company}) — Nota ATS ${t.score}%\n\nResumo: ${t.summary}\n\nHabilidades que batem com esta vaga: ${t.matched.join(', ')||'—'}\n\nExperiência (reordenada para esta vaga):\n${t.experience.map(e=>'- '+e).join('\n')}\n\nCarta de apresentação:\n${buildCoverLetter(t)}`;
};
window.tailorFor=id=>{
  const job=jobs.find(x=>x.id===id); if(!job) return;
  if(!profile || (!profile.name && !profile.rawText)){
    alert('Primeiro salve seu perfil na aba 1 — envie o PDF ou preencha o formulário.');
    document.querySelector('[data-tab="perfil"]').click(); return;
  }
  const item=buildTailoredForJob(job);
  tailored=[item,...tailored.filter(t=>t.jobId!==job.id)];
  if(typeof upsertApplication==='function') upsertApplication(job,'Currículo gerado');
  store.set('empregamatch_tailored',tailored);
  renderTailored();
  showPreview(item);
  document.querySelector('[data-tab="sobmedida"]').click();
};
function renderTailored(){
  $('#tailoredCount').textContent=tailored.length;
  const el=$('#tailoredList');
  if(!tailored.length){ el.innerHTML='<p class="muted">Nenhum currículo gerado ainda.</p>'; return; }
  el.innerHTML=tailored.map(t=>{
    const cls=t.score>=70?'good':t.score>=40?'mid':'low';
    return `<article class="job">
      <h3>${esc(t.jobTitle)} — ${esc(t.company)}</h3>
      <div>Nota ATS: <span class="score ${cls}">${t.score}%</span> • gerado em ${esc(t.createdAt)}</div>
      <div class="tags">${t.matched.map(m=>`<span class="tag"><span class="material-symbols-rounded">check</span> ${esc(m)}</span>`).join('')}${t.missing.slice(0,6).map(m=>`<span class="tag miss">falta: ${esc(m)}</span>`).join('')}</div>
      ${t.missing.length?`<p class="muted">Para subir a nota, inclua no currículo (se for verdade): <b>${esc(t.missing.slice(0,5).join(', '))}</b> — só adicione o que você realmente sabe.</p>`:''}
      <div class="row"><button class="btn primary" onclick="showPreviewById('${t.id}')">Ver currículo</button>${t.url?`<a class="btn" href="${esc(t.url)}" target="_blank" rel="noopener">Abrir vaga ↗</a>`:''}</div>
    </article>`;
  }).join('');
}
window.showPreviewById=id=>{ const t=tailored.find(x=>x.id===id); if(t) showPreview(t); };
function showPreview(t){
  currentTailored=t;
  $('#resumePreview').hidden=false;
  $('#previewTitle').textContent=`Currículo sob medida — ${t.jobTitle}`;
  $('#previewMeta').textContent=`${t.company} • Nota ATS ${t.score}% • Gerado em ${t.createdAt}`;
  const p=profile;
  $('#previewBody').innerHTML=`
    <h2>${esc(p.name||'Seu nome')}</h2>
    <div class="muted">${esc(p.title||'')} • ${esc(p.location||'')} • ${esc(p.email||'')} • ${esc(p.phone||'')} • ${esc(p.links||'')}</div>
    <h3>Resumo — adaptado para esta vaga</h3><p>${esc(t.summary)}</p>
    <h3>Habilidades que batem com a vaga</h3><p>${t.matched.map(esc).join(' • ')||'—'}</p>
    <h3>Experiência — reordenada por relevância</h3><ul>${t.experience.map(e=>`<li>${esc(e)}</li>`).join('')||'<li>Adicione suas experiências na aba 1.</li>'}</ul>
    <h3>Formação</h3><p>${esc(p.education||'—')}</p>`;
  $('#coverLetter').value=buildCoverLetter(t);
  $('#resumePreview').scrollIntoView({behavior:'smooth'});
}
$('#closePreview').addEventListener('click',()=>{ $('#resumePreview').hidden=true; });
$('#printResumeBtn').addEventListener('click',()=>window.print());
$('#copyCoverBtn').addEventListener('click',()=>{ navigator.clipboard.writeText($('#coverLetter').value); alert('Carta copiada.'); });
$('#downloadMdBtn').addEventListener('click',()=>{
  if(!currentTailored) return;
  const t=currentTailored, p=profile;
  const md=`# ${p.name} — ${t.jobTitle}\n\n${t.summary}\n\n## Habilidades\n${t.matched.join(', ')}\n\n## Experiência\n${t.experience.map(e=>'- '+e).join('\n')}\n\n## Carta\n${$('#coverLetter').value}\n`;
  const blob=new Blob([md],{type:'text/markdown'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`curriculo-${t.jobTitle.replace(/[^a-z0-9]+/gi,'-')}.md`; a.click();
});

// init
fillProfileForm(profile);
renderJobs();
renderTailored();
if(!jobs.length) jobs=SAMPLE_JOBS.slice(), renderJobs();
