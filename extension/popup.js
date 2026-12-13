// EmpregaMatch — popup da extensão
const statusEl = document.getElementById('status');
const baseInput = document.getElementById('baseUrl');

chrome.storage.local.get('empregatchBaseUrl', data => {
  if (data.empregatchBaseUrl) baseInput.value = data.empregatchBaseUrl;
});
baseInput.addEventListener('change', () => {
  chrome.storage.local.set({ empregatchBaseUrl: baseInput.value.trim() });
});

function toBase64Url(text) {
  return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

document.getElementById('importBtn').addEventListener('click', async () => {
  statusEl.textContent = 'Lendo a vaga…';
  try {
    const tab = await activeTab();
    const res = await chrome.tabs.sendMessage(tab.id, { type: 'extractJob' });
    if (!res || !res.ok || !res.job || !res.job.title) throw new Error('não achei a vaga nesta página');
    const payload = toBase64Url(JSON.stringify(res.job));
    await chrome.tabs.create({ url: baseInput.value.trim() + '#import=' + payload });
    statusEl.textContent = 'Vaga importada: ' + res.job.title;
  } catch (e) {
    statusEl.textContent = 'Não consegui ler esta página. Abra a vaga no LinkedIn/Gupy/Indeed e tente de novo.';
  }
});

document.getElementById('fillBtn').addEventListener('click', async () => {
  statusEl.textContent = 'Preenchendo…';
  try {
    const tab = await activeTab();
    const res = await chrome.tabs.sendMessage(tab.id, { type: 'autofill' });
    if (res && res.error) {
      statusEl.textContent = 'Perfil não sincronizado: abra o EmpregaMatch uma vez (com o perfil salvo) e volte aqui.';
    } else {
      statusEl.textContent = (res && res.filled ? res.filled + ' campo(s) preenchido(s). ' : 'Nenhum campo reconhecido nesta página. ') + 'Revise antes de enviar.';
    }
  } catch (e) {
    statusEl.textContent = 'Não consegui acessar esta página.';
  }
});
