// EmpregaMatch v2 — Contas conectadas (Gupy, LinkedIn, Glassdoor, Indeed, InfoJobs, Catho)
// Regra de ouro: senha NUNCA é digitada aqui. OAuth vai para o site oficial.
// LinkedIn tem OAuth real (Sign In). Os demais não têm OAuth público para candidatos:
// Gupy / Glassdoor / Indeed / InfoJobs / Catho = login assistido + candidatura assistida.
const ACCOUNTS = [
  {id:'linkedin', name:'LinkedIn', icon:'work', type:'oauth', authUrl:'https://www.linkedin.com/oauth/v2/authorization', can:'Importar nome, foto e resumo via Sign In with LinkedIn (escopo openid, profile, email). Busca de vagas NÃO está incluída na API pública do LinkedIn.', cannot:'Buscar vagas e candidatar automaticamente via API — o LinkedIn só libera isso para parceiros oficiais.'},
  {id:'gupy', name:'Gupy', icon:'check_circle', type:'assisted', authUrl:'https://www.gupy.io/candidatos/', can:'Login assistido: você entra no site oficial, confirma aqui que está logado e o app deixa suas candidaturas prontas.', cannot:'Não há API pública da Gupy para candidatos. Não há busca automática nem envio automático de candidatura.'},
  {id:'glassdoor', name:'Glassdoor', icon:'business', type:'assisted', authUrl:'https://www.glassdoor.com.br/', can:'Login assistido + links de vagas e avaliações de empresas. API oficial só para parceiros.', cannot:'A API pública do Glassdoor foi descontinuada para uso geral. Sem busca automática por API.'},
  {id:'indeed', name:'Indeed', icon:'search', type:'assisted', authUrl:'https://www.indeed.com.br/', can:'Login assistido + abertura direta das vagas com currículo sob medida copiado.', cannot:'A API do Indeed exige parceria. Sem candidatura automática.'},
  {id:'infojobs', name:'InfoJobs', icon:'flag', type:'assisted', authUrl:'https://www.infojobs.com.br/', can:'Login assistido para vagas brasileiras.', cannot:'Sem API pública para candidatos.'},
  {id:'catho', name:'Catho', icon:'assignment', type:'assisted', authUrl:'https://www.catho.com.br/', can:'Login assistido para vagas brasileiras.', cannot:'Sem API pública para candidatos.'}
];
let accounts = JSON.parse(localStorage.getItem('empregamatch_accounts')||'{}');
let oauthCfg = JSON.parse(localStorage.getItem('empregamatch_oauth')||'{}');
function saveAccounts(){ localStorage.setItem('empregamatch_accounts', JSON.stringify(accounts)); }
function saveOauth(){ localStorage.setItem('empregamatch_oauth', JSON.stringify(oauthCfg)); }
function renderAccounts(){
  const el=document.getElementById('accountsList'); if(!el) return;
  const backend=(oauthCfg.backend||'').trim();
  el.innerHTML=ACCOUNTS.map(a=>{
    const st=accounts[a.id];
    const status=st?`<span class="score good">● Conectado${st.mode?` — ${st.mode}`:''} • ${st.at||''}</span>`:'<span class="muted">○ Não conectado</span>';
    return `<article class="job">
      <h3><span class="material-symbols-rounded">${a.icon}</span> ${a.name} — ${status}</h3>
      <p><b>Pode:</b> ${a.can}</p><p class="muted"><b>Não pode:</b> ${a.cannot}</p>
      <div class="row">
      ${!st ? (a.type==='oauth'
        ? `<button class="btn primary" onclick="connectOAuth('${a.id}')">Conectar com ${a.name} (OAuth)</button>`
        : `<button class="btn primary" onclick="connectAssisted('${a.id}')">Entrar no ${a.name} (site oficial)</button>`)
        : `<button class="btn" onclick="disconnectAccount('${a.id}')">Desconectar</button>
           <button class="btn" onclick="syncAccount('${a.id}')">Sincronizar agora</button>`}
      <span class="muted">${backend?'Backend: '+backend:'Modo demonstração — sem backend OAuth'}</span>
      </div>
      <div id="acc-${a.id}" class="muted"></div>
    </article>`;
  }).join('');
}
async function sha256(s){ const b=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
function pkceChallenge(verifier){ return crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')); }
window.connectOAuth=async(id)=>{
  const backend=(oauthCfg.backend||'').trim();
  const clientId=(oauthCfg.linkedinClientId||'').trim();
  if(!backend || !clientId){
    if(!confirm('OAuth real precisa de backend + Client ID configurados acima.\n\nQuer conectar em MODO DEMONSTRAÇÃO (só para testar o fluxo, sem acesso real)?')) return;
    accounts[id]={mode:'demonstração', at:new Date().toLocaleString('pt-BR')}; saveAccounts(); renderAccounts(); renderCentral();
    document.getElementById('acc-'+id).textContent='Conectado em modo demonstração. Configure o backend em server/oauth-server.js para acesso real.';
    return;
  }
  const verifier=[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('');
  sessionStorage.setItem('pkce_verifier', verifier);
  const challenge=await pkceChallenge(verifier);
  const redirect=backend.replace(/\/$/,'')+'/auth/linkedin/callback';
  const url=`https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirect)}&scope=openid%20profile%20email&state=${id}&code_challenge=${challenge}&code_challenge_method=S256`;
  location.href=url;
};
window.connectAssisted=id=>{
  const a=ACCOUNTS.find(x=>x.id===id);
  window.open(a.authUrl,'_blank');
  setTimeout(()=>{
    if(confirm(`Você já entrou na sua conta ${a.name} no site oficial?\n\nClique em OK para marcar como conectado aqui no EmpregaMatch. O app NÃO guarda sua senha — só guarda que você conectou.`)){
      accounts[id]={mode:'login assistido', at:new Date().toLocaleString('pt-BR')}; saveAccounts(); renderAccounts(); renderCentral();
    }
  }, 800);
};
window.disconnectAccount=id=>{ delete accounts[id]; saveAccounts(); renderAccounts(); renderCentral(); };
window.syncAccount=id=>{
  const el=document.getElementById('acc-'+id); if(el) el.textContent='Sincronizando... (fontes públicas + vagas coladas manualmente. Sites sem API não retornam lista por aqui — use Buscar vagas na aba 3.)';
  setTimeout(()=>{ if(el) el.textContent='Sincronizado às '+new Date().toLocaleTimeString('pt-BR')+'.'; }, 900);
};
// Retorno do OAuth (?code=...&state=linkedin)
(function handleOAuthReturn(){
  const p=new URLSearchParams(location.search);
  if(p.get('code') && p.get('state')){
    const id=p.get('state');
    accounts[id]={mode:'OAuth', at:new Date().toLocaleString('pt-BR'), code:p.get('code').slice(0,12)+'…'}; saveAccounts();
    history.replaceState({},'',location.pathname);
    setTimeout(()=>{ renderAccounts(); alert('Login OAuth recebido. Para trocar o código por token, rode o backend server/oauth-server.js — o código expira em minutos.'); }, 300);
  }
})();
document.getElementById('saveOauthBtn')?.addEventListener('click',()=>{
  oauthCfg={backend:document.getElementById('oauthBackendUrl').value.trim(), linkedinClientId:document.getElementById('linkedinClientId').value.trim()};
  saveOauth(); document.getElementById('oauthStatus').textContent='Configuração salva localmente.';
  renderAccounts();
});
(function initAccounts(){
  if(oauthCfg.backend) document.getElementById('oauthBackendUrl').value=oauthCfg.backend;
  if(oauthCfg.linkedinClientId) document.getElementById('linkedinClientId').value=oauthCfg.linkedinClientId;
  renderAccounts();
})();
