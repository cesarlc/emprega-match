// EmpregaMatch v3 — Modo lote assistido
// Regra central, pedida pelo Cesar: UM currículo sob medida POR VAGA.
// Nada de um currículo genérico para todas as vagas do lote.
// Cada vaga selecionada passa, individualmente, por buildTailoredForJob():
// palavras-chave daquela vaga + perfil -> nota ATS própria, resumo reescrito
// só para ela, experiências reordenadas só para ela e carta própria.
//
// A candidatura continua ASSISTIDA (não 100% automática): o sistema gera
// cada currículo, copia o texto daquela vaga e abre a vaga original —
// o envio final é confirmado por você no site oficial, 1 vaga por vez,
// para não violar os termos dos sites nem arriscar bloquear sua conta.
// Abrir muitas abas de uma vez seria bloqueado pelo navegador, por isso
// o lote anda em sequência, com sua confirmação entre uma vaga e a próxima.
let batchSelected = new Set(JSON.parse(localStorage.getItem('empregamatch_batch') || '[]'));

function saveBatchSelection() {
  localStorage.setItem('empregamatch_batch', JSON.stringify([...batchSelected]));
}
function selectedJobs() {
  return (typeof jobs !== 'undefined' ? jobs : []).filter(j => batchSelected.has(j.id));
}
window.toggleBatchSelect = function (id, checked) {
  if (checked) batchSelected.add(id); else batchSelected.delete(id);
  saveBatchSelection();
  updateBatchUI();
};
window.selectAllBatch = function () {
  (typeof jobs !== 'undefined' ? jobs : []).forEach(j => batchSelected.add(j.id));
  saveBatchSelection();
  renderJobs();
  updateBatchUI();
};
window.clearBatch = function () {
  batchSelected.clear();
  saveBatchSelection();
  renderJobs();
  updateBatchUI();
};

function batchStatus(msg) {
  const el = document.getElementById('batchStatus');
  if (el) el.textContent = msg;
}
window.updateBatchUI = function () {
  const sel = selectedJobs();
  const countEl = document.getElementById('batchCount');
  if (countEl) countEl.textContent = String(sel.length);
  const genBtn = document.getElementById('generateBatchBtn');
  const applyBtn = document.getElementById('applyBatchBtn');
  if (genBtn) genBtn.disabled = sel.length === 0;
  if (applyBtn) applyBtn.disabled = sel.length === 0;
  const listEl = document.getElementById('batchList');
  if (!listEl) return;
  if (!sel.length) {
    listEl.innerHTML = '<p class="muted">Nenhuma vaga selecionada. Marque “Selecionar para o lote” nas vagas da lista abaixo.</p>';
    return;
  }
  listEl.innerHTML = sel.map(j => {
    const t = (typeof tailored !== 'undefined' ? tailored : []).find(x => x.jobId === j.id);
    return `<div class="batch-item">
      <div><strong>${j.title}</strong> — ${j.company}</div>
      <div class="muted">${t ? `<span class="material-symbols-rounded">check_circle</span> Currículo próprio gerado — Nota ATS ${t.score}% • ${t.createdAt}` : '○ Sem currículo próprio ainda — será gerado no lote'}</div>
    </div>`;
  }).join('');
};

// Gera 1 currículo por vaga selecionada — cada um com sua própria nota ATS.
window.generateBatchTailored = function () {
  const sel = selectedJobs();
  if (!sel.length) { alert('Selecione ao menos 1 vaga marcando “Selecionar para o lote”.'); return; }
  if (!profile || (!profile.name && !profile.rawText)) {
    alert('Primeiro salve seu perfil na aba 1 — envie o PDF ou preencha o formulário.');
    document.querySelector('[data-tab="perfil"]').click();
    return;
  }
  const results = [];
  sel.forEach(job => {
    // buildTailoredForJob() é chamado 1 vez POR vaga, com a descrição dela.
    const item = buildTailoredForJob(job);
    tailored = [item, ...tailored.filter(t => t.jobId !== job.id)];
    if (typeof upsertApplication === 'function') upsertApplication(job, 'Currículo gerado');
    results.push(item);
  });
  store.set('empregamatch_tailored', tailored);
  renderTailored();
  renderJobs();
  updateBatchUI();
  const scores = results.map(r => `${r.jobTitle} — ATS ${r.score}%`).join('\n• ');
  batchStatus(`${results.length} ${(typeof t==='function'?t('batchDone'):'currículo(s) gerado(s) — 1 por vaga, cada um com sua própria nota ATS.')}`);
  alert(`Lote pronto — 1 currículo por vaga:\n\n• ${scores}\n\nVeja cada um na aba “Currículos sob medida”. Nenhum currículo foi reutilizado entre vagas.`);
};

// Candidatura em lote, assistida e sequencial: 1 vaga por vez.
// Para cada vaga: garante o currículo próprio dela, copia o texto DELA,
// abre a vaga original e marca como Candidatado. Você confirma o envio
// no site e clica OK para ir para a próxima — sem abrir 10 abas de uma vez.
window.applyBatchAssisted = async function () {
  const sel = selectedJobs();
  if (!sel.length) { alert('Selecione ao menos 1 vaga marcando “Selecionar para o lote”.'); return; }
  if (!profile || (!profile.name && !profile.rawText)) {
    alert('Primeiro salve seu perfil na aba 1 — envie o PDF ou preencha o formulário.');
    document.querySelector('[data-tab="perfil"]').click();
    return;
  }
  if (typeof requireCaptchaForApply === 'function' && !window._captchaBypass) {
    if (!captchaOk && !confirm('Você ainda não validou o reCAPTCHA nesta sessão. Continuar sem validar? (recomendado: validar no login)')) return;
  }
  let done = 0;
  for (let i = 0; i < sel.length; i++) {
    const job = sel[i];
    // Garante: se esta vaga ainda não tem currículo próprio, gera agora — só para ela.
    let t = tailored.find(x => x.jobId === job.id);
    if (!t) {
      t = buildTailoredForJob(job);
      tailored = [t, ...tailored.filter(x => x.jobId !== job.id)];
      store.set('empregamatch_tailored', tailored);
      renderTailored();
    }
    const text = (typeof tailoredCopyText === 'function') ? tailoredCopyText(job.id) : t.summary;
    try { await navigator.clipboard.writeText(text); } catch (e) { /* clipboard pode exigir gesto — o texto está na aba Sob medida */ }
    if (typeof upsertApplication === 'function') upsertApplication(job, 'Candidatado');
    if (job.url) window.open(job.url, '_blank');
    done++;
    batchStatus(`Lote: ${done} de ${sel.length} — ${job.title} (${job.company}) — currículo próprio copiado, vaga aberta.`);
    updateBatchUI();
    renderJobs();
    if (i < sel.length - 1) {
      const next = sel[i + 1];
      const goOn = confirm(
        `Vaga ${done} de ${sel.length} pronta para enviar:\n\n${job.title} — ${job.company}\nNota ATS ${t.score}% — currículo próprio desta vaga copiado.\n\n1. Confirme o envio na aba da vaga que acabou de abrir.\n2. Clique OK aqui para ir para a próxima vaga:\n${next.title} — ${next.company}\n\nClique Cancelar para parar o lote aqui (as ${done} já marcadas ficam como “Candidatado”).`
      );
      if (!goOn) {
        batchStatus(`Lote parado em ${done} de ${sel.length}. As vagas prontas já estão como “Candidatado” no acompanhamento.`);
        return;
      }
    }
  }
  batchStatus(`Lote concluído: ${done} de ${sel.length} vaga(s) — cada uma com seu próprio currículo. Confirme o envio da última vaga na aba aberta.`);
  alert(`Lote concluído: ${done} vaga(s).\n\nCada vaga foi aberta com o seu próprio currículo sob medida copiado. Confirme o envio da última vaga no site — todas já estão marcadas como “Candidatado” no acompanhamento.`);
};

document.getElementById('selectAllBatchBtn')?.addEventListener('click', selectAllBatch);
document.getElementById('clearBatchBtn')?.addEventListener('click', clearBatch);
document.getElementById('generateBatchBtn')?.addEventListener('click', generateBatchTailored);
document.getElementById('applyBatchBtn')?.addEventListener('click', applyBatchAssisted);
updateBatchUI();
