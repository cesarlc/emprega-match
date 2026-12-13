// EmpregaMatch — extensão do Chrome (content script)
// Roda no navegador do próprio usuário, na página onde ele já está logado.
// 1) No site do EmpregaMatch: sincroniza o perfil para a extensão.
// 2) Em sites de vagas: extrai a vaga aberta (JSON-LD JobPosting ou DOM).
// 3) Em formulários de candidatura: preenche campos com o perfil.
// A extensão NUNCA envia candidatura sozinha — quem clica em enviar é o usuário.
(function () {
  'use strict';

  // --- 1) Sincroniza o perfil quando está no EmpregaMatch ---
  try {
    const raw = localStorage.getItem('empregamatch_profile');
    if (raw && /emprega-match|localhost/.test(location.hostname)) {
      chrome.storage.local.set({ empregatchProfile: JSON.parse(raw) });
    }
  } catch (e) { /* sem perfil ainda */ }

  function stripHtml(html) {
    const d = document.createElement('div');
    d.innerHTML = html || '';
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }

  // --- 2) Extração da vaga ---
  function fromJsonLd() {
    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (const s of scripts) {
      try {
        const data = JSON.parse(s.textContent);
        const items = Array.isArray(data) ? data : [data];
        for (const item of items) {
          const graph = item['@graph'] || [item];
          for (const node of graph) {
            if (node && node['@type'] === 'JobPosting') {
              const loc = node.jobLocation && node.jobLocation.address
                ? [node.jobLocation.address.addressLocality, node.jobLocation.address.addressRegion, node.jobLocation.address.addressCountry].filter(Boolean).join(', ')
                : (node.jobLocationType === 'TELECOMMUTE' ? 'Remoto' : '');
              return {
                title: node.title || '',
                company: (node.hiringOrganization && node.hiringOrganization.name) || '',
                location: loc,
                description: stripHtml(node.description || '').slice(0, 4000),
              };
            }
          }
        }
      } catch (e) { /* JSON-LD inválido: tenta o próximo */ }
    }
    return null;
  }

  function fromDom() {
    const h1 = document.querySelector('h1');
    const title = (h1 && h1.textContent.trim()) || document.title.split('|')[0].split('-')[0].trim();
    const main = document.querySelector('main') || document.body;
    const text = (main.innerText || '').replace(/\n{3,}/g, '\n\n').trim();
    // Empresa: tenta meta og:site_name ou o trecho após o título da página.
    const og = document.querySelector('meta[property="og:site_name"]');
    return {
      title: title.slice(0, 200),
      company: og ? og.content : '',
      location: /remoto|remote/i.test(text.slice(0, 2000)) ? 'Remoto' : '',
      description: text.slice(0, 4000),
    };
  }

  function extractJob() {
    const job = fromJsonLd() || fromDom();
    job.url = location.href;
    job.source = 'Extensão (' + location.hostname.replace('www.', '') + ')';
    return job;
  }

  // --- 3) Preenchimento de formulário com o perfil ---
  const FIELD_RULES = [
    { keys: ['full name', 'nome completo', 'seu nome', 'name', 'nome'], value: p => p.name },
    { keys: ['e-mail', 'email'], value: p => p.email },
    { keys: ['phone', 'telefone', 'celular', 'whatsapp', 'mobile'], value: p => p.phone },
    { keys: ['linkedin'], value: p => p.linkedin },
    { keys: ['city', 'cidade', 'location', 'localização', 'localizacao'], value: p => p.location },
    { keys: ['salary', 'pretensão', 'pretensao', 'remuneração', 'remuneracao'], value: p => p.answers && p.answers.salary },
    { keys: ['english', 'inglês', 'ingles'], value: p => p.answers && p.answers.english },
    { keys: ['availability', 'disponibilidade', 'start date', 'início', 'inicio'], value: p => p.answers && p.answers.availability },
  ];

  function fieldHint(el) {
    const label = el.id ? document.querySelector('label[for="' + CSS.escape(el.id) + '"]') : null;
    return [el.name, el.id, el.placeholder, el.getAttribute('aria-label'), el.autocomplete, label && label.textContent]
      .filter(Boolean).join(' ').toLowerCase();
  }

  function autofill(profile) {
    if (!profile) return { filled: 0, error: 'sem perfil sincronizado' };
    let filled = 0;
    const fields = document.querySelectorAll('input:not([type=hidden]):not([type=password]):not([type=file]):not([type=checkbox]):not([type=radio]):not([type=submit]), textarea');
    fields.forEach(el => {
      if (el.value && el.value.trim()) return; // não sobrescreve o que já foi digitado
      const hint = fieldHint(el);
      for (const rule of FIELD_RULES) {
        if (rule.keys.some(k => hint.includes(k))) {
          const v = rule.value(profile);
          if (v) {
            el.focus();
            el.value = v;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.style.outline = '2px solid #14b8a6';
            filled++;
          }
          break;
        }
      }
    });
    return { filled };
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'extractJob') {
      sendResponse({ ok: true, job: extractJob() });
      return true;
    }
    if (msg.type === 'autofill') {
      chrome.storage.local.get('empregatchProfile', data => {
        sendResponse(Object.assign({ ok: true }, autofill(data.empregatchProfile)));
      });
      return true;
    }
    return false;
  });
})();
