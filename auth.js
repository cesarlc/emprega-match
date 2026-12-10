// EmpregaMatch v2 — Login local + reCAPTCHA v2
// Login local: e-mail + senha com hash SHA-256, guardado só no navegador (localStorage).
// NÃO é autenticação de servidor. Para produção, use o backend em server/ com bcrypt + sessão.
// reCAPTCHA v2: chave de TESTE do Google (sempre passa em localhost). Troque pela sua em
// Google reCAPTCHA Admin → v2 Checkbox → copie a Site Key para RECAPTCHA_SITE_KEY e a Secret para o backend.
const RECAPTCHA_SITE_KEY = '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI'; // CHAVE DE TESTE — troque em produção
let captchaOk = false;
let currentUser = JSON.parse(localStorage.getItem('empregamatch_session')||'null');
// O salt 'vagamatch:' é mantido de propósito: mudar quebraria o login local de quem já criou conta.
function hashPass(p){ return crypto.subtle.digest('SHA-256', new TextEncoder().encode('vagamatch:'+p)).then(b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')); }
function getUsers(){ return JSON.parse(localStorage.getItem('empregamatch_users')||'{}'); }
function saveUsers(u){ localStorage.setItem('empregamatch_users', JSON.stringify(u)); }
window.onCaptchaOk = function(){ captchaOk=true; const s=document.getElementById('captchaStatus'); if(s) s.textContent='reCAPTCHA validado.'; };
window.onCaptchaExpired = function(){ captchaOk=false; };
function renderCaptcha(){
  const el=document.getElementById('recaptchaBox'); if(!el) return;
  if(window.grecaptcha && !el.dataset.rendered){
    try{ grecaptcha.render(el,{sitekey:RECAPTCHA_SITE_KEY, callback:window.onCaptchaOk, 'expired-callback':window.onCaptchaExpired}); el.dataset.rendered='1'; }
    catch(e){ el.innerHTML='<label><input type="checkbox" id="captchaFallback"> Não sou um robô (modo offline — marque para continuar)</label>'; document.getElementById('captchaFallback').addEventListener('change',e=>{captchaOk=e.target.checked;}); }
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
  if(currentUser){ if(btn) btn.textContent='Sair ('+currentUser.email+')'; if(label) label.textContent='Logado como '+currentUser.email; }
  else { if(btn) btn.textContent='<span class="material-symbols-rounded">lock</span> Entrar / Criar conta'; if(label) label.textContent='Você está no modo visitante — seus dados ficam neste aparelho.'; }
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
