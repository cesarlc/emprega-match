// EmpregaMatch v2 — Login local + reCAPTCHA v2
// Login local: e-mail + senha com hash SHA-256, guardado só no navegador (localStorage).
// NÃO é autenticação de servidor. Para produção, use o backend em server/ com bcrypt + sessão.
//
// reCAPTCHA v2 — CHAVE REAL (sem passar a chave para ninguém):
//   1. Crie as chaves em https://www.google.com/recaptcha/admin
//      (tipo "v2 — Não sou um robô", domínio emprega-match.nextstageflow.tech).
//   2. Site Key  → cole AQUI, em RECAPTCHA_SITE_KEY (único lugar do front-end).
//   3. Secret Key → cole em server/.env, em RECAPTCHA_SECRET (NUNCA no front-end
//      nem no GitHub). O backend valida o token em POST /api/verify-captcha.
//   Detalhes em README.md → "reCAPTCHA v2 — chave real".
const TEST_SITE_KEY = '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI'; // chave de TESTE do Google
// Site Key real, colada pelo Cesar no GitHub (commit cf837b2). É uma chave
// pública por desenho — ela vai no código do front-end mesmo. A Secret é que
// nunca vai para o repo: fica só em server/.env (RECAPTCHA_SECRET).
const RECAPTCHA_SITE_KEY = '6LfsvEQuAAAAAPFK2YechBrT3CxOPX6cUuGclhA5';
let captchaOk = false;
let currentUser = JSON.parse(localStorage.getItem('empregamatch_session')||'null');
// O salt 'vagamatch:' é mantido de propósito: mudar quebraria o login local de quem já criou conta.
function hashPass(p){ return crypto.subtle.digest('SHA-256', new TextEncoder().encode('vagamatch:'+p)).then(b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')); }
function getUsers(){ return JSON.parse(localStorage.getItem('empregamatch_users')||'{}'); }
function saveUsers(u){ localStorage.setItem('empregamatch_users', JSON.stringify(u)); }
// Aviso de chave de teste vai para o console do navegador, não para a tela:
// é informação de desenvolvedor, o usuário não precisa ver.
if(RECAPTCHA_SITE_KEY===TEST_SITE_KEY) console.warn('EmpregaMatch: reCAPTCHA v2 com chave de TESTE do Google. Troque pela sua chave em auth.js (RECAPTCHA_SITE_KEY). Veja README.md → reCAPTCHA.');
// O callback do Google recebe o token. O desafio já foi resolvido no navegador,
// mas o token só é confiável de verdade depois de validado no servidor —
// por isso tentamos POST /api/verify-captcha (backend em server/).
// Sem backend (hospedagem estática, como a Hostinger), a validação fica só
// no navegador e o login segue normalmente.
window.onCaptchaOk = async function(token){
  captchaOk=true;
  if(!token) return;
  try{
    const r=await fetch('/api/verify-captcha',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});
    if(!r.ok) return; // sem backend por perto — mantém a validação do navegador
    const d=await r.json();
    if(d.ok===false && d.verified!==false){ captchaOk=false; alert('reCAPTCHA não validado pelo servidor. Tente novamente.'); if(window.grecaptcha) grecaptcha.reset(); }
  }catch(e){ /* sem backend — mantém a validação do navegador */ }
};
window.onCaptchaExpired = function(){ captchaOk=false; };
function renderCaptchaFallback(){
  const el=document.getElementById('recaptchaBox'); if(!el || el.dataset.rendered) return;
  el.innerHTML='<label><input type="checkbox" id="captchaFallback"> Não sou um robô (modo offline — marque para continuar)</label>';
  document.getElementById('captchaFallback').addEventListener('change',e=>{captchaOk=e.target.checked;});
  el.dataset.rendered='1';
}
let captchaTries = 0;
function renderCaptcha(){
  const el=document.getElementById('recaptchaBox'); if(!el) return;
  if(el.dataset.rendered) return;
  // O script do Google carrega com async/defer: abrir o login rápido demais
  // fazia o código desistir na hora e cair no checkbox offline. Agora espera
  // até 2s pelo grecaptcha antes de desistir.
  // Sem o script do Google (offline ou bloqueado), o login ficava travado
  // sem nenhuma forma de confirmar — por isso o checkbox de fallback.
  // Isso também deixa o login testável nos testes automatizados (Playwright).
  if(!window.grecaptcha){
    if(captchaTries<10){ captchaTries++; setTimeout(renderCaptcha,200); return; }
    renderCaptchaFallback(); return;
  }
  try{ grecaptcha.render(el,{sitekey:RECAPTCHA_SITE_KEY, callback:window.onCaptchaOk, 'expired-callback':window.onCaptchaExpired}); el.dataset.rendered='1'; }
  catch(e){ renderCaptchaFallback(); }
}
function captchaPassed(){
  if(captchaOk) return true;
  const fb=document.getElementById('captchaFallback'); if(fb && fb.checked) return true;
  alert('Confirme o reCAPTCHA (“Não sou um robô”) antes de continuar.');
  return false;
}
function updateAuthUI(){
  const btn=document.getElementById('authBtn'); const label=document.getElementById('authUserLabel');
  // O botão tem ícone Material (HTML) — por isso innerHTML, não textContent:
  // textContent escapa o <span> e mostra o código na tela, como estava quebrado.
  const tr=k=>(typeof t==='function'?t(k):k);
  if(currentUser){
    // Login local mostra o e-mail; login com LinkedIn mostra o nome (quando
    // o backend devolve) — nunca injeta nome/e-mail como HTML.
    // Nome do LinkedIn; se a sessão antiga não tem, usa o nome do perfil.
    let profileName='';
    try{ profileName=(JSON.parse(localStorage.getItem('empregamatch_profile')||'{}').name||'').trim(); }catch(e){}
    const who=currentUser.name||profileName||(currentUser.email&&currentUser.email!=='linkedin'?currentUser.email:'LinkedIn');
    if(btn){ btn.innerHTML=''; if(currentUser.photo){ const img=document.createElement('img'); img.src=currentUser.photo; img.alt=''; img.className='avatar-top'; img.onerror=()=>{ img.remove(); }; btn.appendChild(img); } else { btn.innerHTML='<span class="material-symbols-rounded">logout</span> '; } btn.appendChild(document.createTextNode(tr('logoutBtn')+' ('+who+')')); }
    if(label) label.textContent=tr('loggedAs')+' '+who;
  }
  else { if(btn) btn.innerHTML='<span class="material-symbols-rounded">lock</span> '+tr('authLogin'); if(label) label.textContent=tr('guestLabel'); }
  if(typeof renderCentral==='function') renderCentral();
}
async function doSignup(){
  if(!captchaPassed()) return;
  const email=document.getElementById('authEmail').value.trim().toLowerCase();
  const pass=document.getElementById('authPass').value;
  if(!email || pass.length<6){ alert('Informe e-mail válido e senha com ao menos 6 caracteres.'); return; }
  const users=getUsers();
  if(users[email] && users[email].hash){ alert('Já existe conta com este e-mail. Use Entrar.'); return; }
  // Conta criada pelo login com LinkedIn (sem senha): cadastrar senha aqui
  // UNIFICA as contas — mesmo e-mail, entra dos dois jeitos.
  const unified=!!users[email];
  users[email]={...(users[email]||{}), hash:await hashPass(pass), createdAt:(users[email]&&users[email].createdAt)||new Date().toISOString()};
  saveUsers(users); currentUser={email, name:users[email].name||'', photo:users[email].photo||'', at:new Date().toISOString()};
  localStorage.setItem('empregamatch_session', JSON.stringify(currentUser));
  document.getElementById('authStatus').textContent=unified?'Contas unificadas: agora você entra com senha ou com LinkedIn.':'Conta criada e login feito.';
  document.getElementById('authModal').hidden=true; // fecha o modal — antes ele ficava aberto por cima do topo
  updateAuthUI();
}
async function doLogin(){
  if(!captchaPassed()) return;
  const email=document.getElementById('authEmail').value.trim().toLowerCase();
  const pass=document.getElementById('authPass').value;
  const users=getUsers(); const u=users[email];
  if(u && !u.hash){ alert('Esta conta entrou pelo LinkedIn e ainda não tem senha. Use "Continuar com LinkedIn" ou cadastre uma senha em Criar conta com o mesmo e-mail para unificar.'); return; }
  if(!u || u.hash!==await hashPass(pass)){ alert('E-mail ou senha inválidos.'); return; }
  currentUser={email, name:u.name||'', photo:u.photo||'', at:new Date().toISOString()};
  localStorage.setItem('empregamatch_session', JSON.stringify(currentUser));
  document.getElementById('authStatus').textContent='Login feito. Bem-vindo(a) de volta.';
  document.getElementById('authModal').hidden=true; // fecha o modal — antes ele ficava aberto por cima do topo
  updateAuthUI();
}
function resetCaptcha(){
  // Token do reCAPTCHA é de uso único: sem reset, o segundo login na mesma
  // aba ficava bloqueado mesmo com o widget marcado (v5.11.0).
  captchaOk=false;
  const fb=document.getElementById('captchaFallback'); if(fb) fb.checked=false;
  if(window.grecaptcha && document.getElementById('recaptchaBox')?.dataset.rendered){ try{ grecaptcha.reset(); }catch(e){} }
}
function doLogout(){ currentUser=null; localStorage.removeItem('empregamatch_session'); resetCaptcha(); updateAuthUI(); }
document.getElementById('authBtn')?.addEventListener('click',()=>{
  if(currentUser){ if(confirm('Sair da conta? Seus dados locais continuam salvos neste aparelho.')) doLogout(); return; }
  document.getElementById('authModal').hidden=false; renderCaptcha();
});
document.getElementById('closeAuth')?.addEventListener('click',()=>{ document.getElementById('authModal').hidden=true; });
document.getElementById('signupBtn')?.addEventListener('click',doSignup);
document.getElementById('loginBtn')?.addEventListener('click',doLogin);
document.getElementById('logoutBtn')?.addEventListener('click',doLogout);
// Exigir captcha antes de candidatar-se (fluxo assistido)
window.requireCaptchaForApply=function(){
  if(captchaOk) return true;
  if(confirm('Para se candidatar, confirme o reCAPTCHA na tela de login.\n\nAbrir login agora?')){ document.getElementById('authModal').hidden=false; renderCaptcha(); }
  return false;
};
// ---------------------------------------------------------------------------
// Login com LinkedIn (OAuth oficial — "Sign In with LinkedIn").
// O clique leva ao backend (server/oauth-server.js), que redireciona para o
// LinkedIn, recebe o código de volta e troca por token usando o
// client_secret guardado SÓ no servidor. A senha do LinkedIn é digitada
// apenas no site oficial do LinkedIn — nunca aqui.
// Sem backend configurado (hospedagem estática), o botão explica o que falta
// em vez de cair num 404 ou fingir que logou.
// ---------------------------------------------------------------------------
function oauthBackendUrl(){
  try{
    let url=(JSON.parse(localStorage.getItem('empregamatch_oauth')||'{}').backend||'').trim().replace(/\/$/,'');
    // Se colarem a URL de callback (ou a de login) no campo do backend, o
    // clique montava /auth/linkedin/callback/auth/linkedin e dava 404
    // (13/12/2026). Remove esses sufixos e fica só a base.
    url=url.replace(/\/auth\/linkedin(\/callback)?$/,'').replace(/\/index\.html$/,'');
    // Backend na mesma origem do site: usa o caminho relativo direto.
    try{ if(url && new URL(url).origin===location.origin) return ''; }catch(e){}
    return url;
  }
  catch(e){ return ''; }
}
async function loginWithLinkedIn(){
  const backend=oauthBackendUrl();
  if(backend){ location.href=backend+'/auth/linkedin'; return; }
  // Sem URL configurada: se o próprio site é servido pelo backend Node,
  // /auth/linkedin existe na mesma origem e responde com redirect para o
  // LinkedIn. Na hospedagem estática ele não existe (404 ou a própria
  // página) — aí mostramos a orientação.
  try{
    const r=await fetch('/auth/linkedin',{redirect:'manual'});
    if(r.type==='opaqueredirect' || (r.status>=300 && r.status<400)){ location.href='/auth/linkedin'; return; }
  }catch(e){ /* sem backend na mesma origem — segue para a orientação */ }
  const status=document.getElementById('authStatus');
  if(!status) return;
  const tr=k=>(typeof t==='function'?t(k):k);
  status.textContent=tr('linkedinNeedsBackend')+' ';
  const go=document.createElement('button');
  go.type='button'; go.className='btn'; go.textContent=tr('tabContas');
  go.addEventListener('click',()=>{
    document.getElementById('authModal').hidden=true;
    const tab=document.querySelector('[data-tab="contas"]'); if(tab) tab.click();
  });
  status.appendChild(go);
}
document.getElementById('linkedinLoginBtn')?.addEventListener('click',loginWithLinkedIn);
// Retorno do backend depois do login no LinkedIn:
// /index.html?linkedin=connected&name=...&email=...
// Cria a sessão local (o topo passa a mostrar quem entrou), marca a conta
// como conectada e preenche nome/e-mail do perfil só se estiverem vazios —
// nunca sobrescreve o que o usuário já preencheu.
(function handleLinkedInReturn(){
  const p=new URLSearchParams(location.search);
  if(p.get('linkedin')!=='connected') return;
  const name=(p.get('name')||'').trim();
  const email=(p.get('email')||'').trim().toLowerCase();
  const picture=(p.get('picture')||'').trim();
  const locale=(p.get('locale')||'').trim();
  // UNIFICAÇÃO: se já existe conta local com o mesmo e-mail do LinkedIn,
  // é a mesma conta — mantém a senha, marca o vínculo e mostra o nome.
  // Se não existe, cria o registro vinculado (sem senha) para uma futura
  // conta com o mesmo e-mail nascer unificada.
  let unified=false;
  if(email){
    try{
      const users=getUsers();
      unified=!!(users[email] && users[email].hash);
      users[email]={...(users[email]||{}), linkedin:true, name:name||(users[email]&&users[email].name)||'', photo:picture||(users[email]&&users[email].photo)||'', createdAt:(users[email]&&users[email].createdAt)||new Date().toISOString()};
      saveUsers(users);
    }catch(e){ /* unificação é extra — o login segue */ }
  }
  currentUser={email:email||'linkedin', name, photo:picture, provider:unified?'linkedin+local':'linkedin', at:new Date().toISOString()};
  localStorage.setItem('empregamatch_session', JSON.stringify(currentUser));
  if(unified) setTimeout(()=>alert('Contas unificadas: sua conta com este e-mail agora entra com senha ou com LinkedIn.'),300);
  try{
    const acc=JSON.parse(localStorage.getItem('empregamatch_accounts')||'{}');
    acc.linkedin={mode:'OAuth', at:new Date().toLocaleString('pt-BR')};
    localStorage.setItem('empregamatch_accounts', JSON.stringify(acc));
    if(typeof accounts!=='undefined') accounts.linkedin=acc.linkedin;
    if(typeof renderAccounts==='function') renderAccounts();
  }catch(e){ /* sessão já criada — o resto é cosmético */ }
  // Puxa os dados do LinkedIn para o perfil: nome, e-mail e foto.
  // Nome/e-mail que o usuário já digitou NÃO são sobrescritos; a foto é
  // sempre atualizada. Se ainda não existe perfil, cria um com esses dados.
  // (O LinkedIn só libera nome/e-mail/foto/idioma para apps comuns —
  // título, experiências e habilidades vêm do PDF exportado do LinkedIn.)
  let filled=false;
  try{
    const prof=JSON.parse(localStorage.getItem('empregamatch_profile')||'null')||{};
    if(!prof.name && name){ prof.name=name; filled=true; }
    if(!prof.email && email){ prof.email=email; filled=true; }
    if(picture && prof.photo!==picture){ prof.photo=picture; filled=true; }
    if(filled){
      localStorage.setItem('empregamatch_profile', JSON.stringify(prof));
      if(typeof profile!=='undefined') profile=prof;
      if(typeof fillProfileForm==='function') fillProfileForm(prof);
    }
  }catch(e){ /* perfil intacto */ }
  // O idioma do LinkedIn vira o idioma da interface, se o usuário nunca escolheu.
  try{
    const lang=locale.split(/[-_]/)[0].toLowerCase();
    const supported=['pt','en','es','fr','de','it','nl','pl','ru','ja','zh','ar'];
    if(lang && supported.includes(lang) && !localStorage.getItem('empregamatch_lang') && typeof window.setLanguage==='function') window.setLanguage(lang);
  }catch(e){ /* idioma atual mantido */ }
  history.replaceState({},'',location.pathname);
  const status=document.getElementById('authStatus');
  if(status) status.textContent=(typeof t==='function'?t(filled?'linkedinProfileFilled':'linkedinConnected'):'Login com LinkedIn feito. Bem-vindo(a)!');
  updateAuthUI();
})();
updateAuthUI();
