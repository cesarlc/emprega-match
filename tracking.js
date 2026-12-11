// EmpregaMatch v2 — Central + Acompanhamento de vagas (funil)
// Centraliza tudo: perfil, contas, vagas, currículos sob medida e candidaturas.
// Status: Novo → Currículo gerado → Candidatado → Entrevista → Oferta / Rejeitado
const STATUSES=['Novo','Currículo gerado','Candidatado','Entrevista','Oferta','Rejeitado'];
let applications = JSON.parse(localStorage.getItem('empregamatch_apps')||'[]');
function saveApps(){ localStorage.setItem('empregamatch_apps', JSON.stringify(applications)); }
function upsertApplication(job, status){
  const ex=applications.find(a=>a.jobId===job.id);
  if(ex){ ex.status=status||ex.status; ex.updatedAt=new Date().toLocaleString('pt-BR'); }
  else applications.unshift({id:'app-'+Date.now(), jobId:job.id, title:job.title, company:job.company, url:job.url||'', source:job.source||'', status:status||'Novo', createdAt:new Date().toLocaleString('pt-BR'), updatedAt:new Date().toLocaleString('pt-BR'), notes:'', followUp:''});
  saveApps(); renderTracking(); renderCentral();
}
window.setAppStatus=(id,status)=>{ const a=applications.find(x=>x.id===id); if(a){ a.status=status; a.updatedAt=new Date().toLocaleString('pt-BR'); saveApps(); renderTracking(); renderCentral(); } };
window.setAppNote=(id)=>{ const a=applications.find(x=>x.id===id); if(!a) return; const n=prompt('Anotação / próximo passo para '+a.title+':', a.notes||''); if(n!==null){ a.notes=n; saveApps(); renderTracking(); } };
window.deleteApp=(id)=>{ if(confirm('Excluir este acompanhamento?')){ applications=applications.filter(x=>x.id!==id); saveApps(); renderTracking(); renderCentral(); } };
window.applyAssisted=function(jobId){
  // Candidatura assistida: exige login local + captcha, copia currículo e abre o site oficial.
  const job=(typeof jobs!=='undefined'?jobs:[]).find(j=>j.id===jobId);
  if(!job) return;
  if(typeof requireCaptchaForApply==='function' && !window._captchaBypass){
    // Se já validou captcha nesta sessão, auth.js guarda captchaOk; se não, pede.
    if(!captchaOk && !confirm('Você ainda não validou o reCAPTCHA nesta sessão. Continuar sem validar? (recomendado: validar no login)')) return;
  }
  // Copia o currículo sob medida DESTA vaga (resumo + habilidades + carta),
  // nunca um texto genérico — cada vaga tem seu próprio currículo.
  const text=(typeof tailoredCopyText==='function')
    ? tailoredCopyText(jobId)
    : (()=>{ const t=(typeof tailored!=='undefined'?tailored:[]).find(x=>x.jobId===jobId); return t?`Currículo sob medida — ${t.jobTitle} (${t.company}) — Nota ATS ${t.score}%\n${t.summary}`:`Vaga: ${job.title} — ${job.company}`; })();
  navigator.clipboard?.writeText(text).catch(()=>{});
  upsertApplication(job,'Candidatado');
  if(job.url) window.open(job.url,'_blank');
  alert('Pronto para candidatar-se:\n\n1. Currículo sob medida + resumo copiados.\n2. A vaga original abriu em outra aba.\n3. Cole / anexe o PDF exportado lá e confirme a candidatura no site.\n\nMarquei como “Candidatado” no acompanhamento.');
};
function renderTracking(){
  const el=document.getElementById('trackingList'); if(!el) return;
  const f=(document.getElementById('trackFilter')?.value)||'';
  const list=applications.filter(a=>!f||a.status===f);
  if(!list.length){ el.innerHTML=`<p class="muted">${(typeof t==='function'?t('noApps'):'Nenhuma candidatura ainda. Gere um currículo sob medida e clique em “Candidatar-se”.')}</p>`; return; }
  el.innerHTML=list.map(a=>`<article class="job">
    <h3>${a.title} — ${a.company}</h3>
    <div class="muted">${a.source} • criada ${a.createdAt} • atualizada ${a.updatedAt} ${a.url?`• <a href="${a.url}" target="_blank" rel="noopener">ver vaga ↗</a>`:''}</div>
    <div class="row"><label>Status <select onchange="setAppStatus('${a.id}',this.value)">${STATUSES.map(s=>`<option ${s===a.status?'selected':''}>${s}</option>`).join('')}</select></label>
    <button class="btn" onclick="setAppNote('${a.id}')"><span class="material-symbols-rounded">edit_note</span> Anotação</button>
    <button class="btn danger-ghost" onclick="deleteApp('${a.id}')">Excluir</button></div>
    ${a.notes?`<p><span class="material-symbols-rounded">edit_note</span> ${a.notes}</p>`:''}
  </article>`).join('');
}
function renderCentral(){
  const el=document.getElementById('centralStats'); if(!el) return;
  const prof=JSON.parse(localStorage.getItem('empregamatch_profile')||'null');
  const accs=JSON.parse(localStorage.getItem('empregamatch_accounts')||'{}');
  const nJobs=(typeof jobs!=='undefined'?jobs.length:0);
  const nTail=(typeof tailored!=='undefined'?tailored.length:0);
  const counts={}; applications.forEach(a=>counts[a.status]=(counts[a.status]||0)+1);
  el.innerHTML=`
    <div class="step"><b>${prof?'✓':'○'}</b><span><strong>Perfil</strong><br>${prof?(prof.name||'Preenchido'):'Falta preencher na aba 1'}</span></div>
    <div class="step"><b>${Object.keys(accs).length}</b><span><strong>Contas conectadas</strong><br>${Object.keys(accs).join(', ')||'Nenhuma — aba 2'}</span></div>
    <div class="step"><b>${nJobs}</b><span><strong>Vagas encontradas</strong><br>${nTail} currículos sob medida</span></div>
    <div class="step"><b>${applications.length}</b><span><strong>Candidaturas</strong><br>${Object.entries(counts).map(([k,v])=>k+': '+v).join(' • ')||'Nenhuma ainda'}</span></div>`;
  const next=document.getElementById('centralNext'); if(next){
    next.innerHTML=applications.filter(a=>a.status==='Entrevista').length?'<p><span class="material-symbols-rounded">target</span> Você tem entrevista(s) marcada(s) — revise o currículo sob medida e a carta antes.</p>':applications.length?'<p>Próximo passo: avance a candidatura mais promissora para “Entrevista” ou gere um novo currículo sob medida.</p>':'<p>Próximo passo: complete o perfil, conecte o LinkedIn e busque sua vaga desejada.</p>';
  }
  renderTracking();
}
document.getElementById('trackFilter')?.addEventListener('change',renderTracking);
renderTracking(); renderCentral();
