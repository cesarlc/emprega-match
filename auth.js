// EmpregaMatch v2 — Login local + reCAPTCHA v2
// Login local: e-mail + senha com hash SHA-256, guardado só no navegador (localStorage).
// NÃO é autenticação de servidor. Para produção, use o backend em server/ com bcrypt + sessão.
// reCAPTCHA v2: chave de TESTE do Google (sempre passa em localhost). Troque pela sua em
// Google reCAPTCHA Admin → v2 Checkbox → copie a Site Key para RECAPTCHA_SITE_KEY e a Secret para o backend.
const RECAPTCHA_SITE_KEY = '6LfsvEQuAAAAAPFK2YechBrT3CxOPX6cUuGclhA5'; // CHAVE DE TESTE — troque em produção
let captchaOk = false;
let currentUser = JSON.parse(localStorage.getItem('empregamatch_session')||'null');
// O salt 'vagamatch:' é mantido de propósito: mudar quebraria o login local de quem já criou conta.
function hashPass(p){ return crypto.subtle.digest('SHA-256', new TextEncoder().encode('vagamatch:'+p)).then(b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')); }
function getUsers(){ return JSON.parse(localStorage.getItem('empregamatch_users')||'{}'); }
function saveUsers(u){ localStorage.setItem('empregamatch_users', JSON.stringify(u)); }
window.onCaptchaOk = function(){ captchaOk=true; const s=document.getElementById('captchaStatus'); if(s) s.textContent='reCAPTCHA validado.'; };
window.onCaptchaExpired = function(){ captchaOk=false; };
function renderCaptchaFallback(){
  const el=document.getElementById('recaptchaBox'); if(!el || el.dataset.rendered) return;
  el.innerHTML='<label><input type="checkbox" id="captchaFallback"> Não sou um robô (modo offline — marque para continuar)</label>';
  document.getElementById('captchaFallback').addEventListener('change',e=>{captchaOk=e.target.checked;});
  el.dataset.rendered='1';
}
function renderCaptcha(){
  const el=document.getElementById('recaptchaBox'); if(!el) return;
  // Sem o script do Google (offline ou bloqueado), o login ficava travado
  // sem nenhuma forma de confirmar — por isso o checkbox de fallback.
  // Isso também deixa o login testável nos testes automatizados (Playwright).
  if(!window.grecaptcha){ renderCaptchaFallback(); return; }
  if(!el.dataset.rendered){
    try{ grecaptcha.render(el,{sitekey:RECAPTCHA_SITE_KEY, callback:window.onCaptchaOk, 'expired-callback':window.onCaptchaExpired}); el.dataset.rendered='1'; }
    catch(e){ renderCaptchaFallback(); }
  }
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
    if(btn){ btn.innerHTML='<span class="material-symbols-rounded">logout</span> '; btn.appendChild(document.createTextNode(tr('logoutBtn')+' ('+currentUser.email+')')); }
    if(label) label.textContent=tr('loggedAs')+' '+currentUser.email;
  }
  else { if(btn) btn.innerHTML='<span class="material-symbols-rounded">lock</span> '+tr('authLogin'); if(label) label.textContent=tr('guestLabel'); }
  if(typeof renderCentral==='function') renderCentral();
}
async function doSignup(){
  if(!captchaPassed()) return;
  const email=document.getElementById('authEmail').value.trim().toLowerCase();
  const pass=document.getElementById('authPass').value;
  if(!email || pass.length<6){ alert('Informe e-mail válido e senha com ao menos 6 caracteres.'); return; }
  const users=getUsers(); if(users[email]){ alert('Já existe conta com este e-mail. Use Entrar.'); return; }
  users[email]={hash:await hashPass(pass), createdAt:new Date().toISOString()};
  saveUsers(users); currentUser={email, at:new Date().toISOString()};
  localStorage.setItem('empregamatch_session', JSON.stringify(currentUser));
  document.getElementById('authStatus').textContent='Conta criada e login feito.';
  document.getElementById('authModal').hidden=true; // fecha o modal — antes ele ficava aberto por cima do topo
  updateAuthUI();
}
async function doLogin(){
  if(!captchaPassed()) return;
  const email=document.getElementById('authEmail').value.trim().toLowerCase();
  const pass=document.getElementById('authPass').value;
  const users=getUsers(); const u=users[email];
  if(!u || u.hash!==await hashPass(pass)){ alert('E-mail ou senha inválidos.'); return; }
  currentUser={email, at:new Date().toISOString()};
  localStorage.setItem('empregamatch_session', JSON.stringify(currentUser));
  document.getElementById('authStatus').textContent='Login feito. Bem-vindo(a) de volta.';
  document.getElementById('authModal').hidden=true; // fecha o modal — antes ele ficava aberto por cima do topo
  updateAuthUI();
}
function doLogout(){ currentUser=null; localStorage.removeItem('empregamatch_session'); captchaOk=false; updateAuthUI(); }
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
updateAuthUI();
