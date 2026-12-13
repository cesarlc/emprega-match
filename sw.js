// As URLs de CSS/JS levam ?v=<versão> de propósito: o CDN da Hostinger
// (hcdn) guarda os arquivos por até 7 dias e já serviu JS antigo depois de
// um deploy (v5.6: botão novo no HTML, auth.js velho no CDN). Com a versão
// na URL, cada deploy busca arquivos novos. Ao subir uma versão, atualize o
// ?v= aqui, no index.html e no workerSrc do pdf.js (app.js) — o teste em
// tests/08-pwa-a11y.spec.js confere que estão em sincronia.
const CACHE='empregamatch-v5.10.1';
const ASSETS=['./','./index.html','./styles.css?v=5.10.1','./app.js?v=5.10.1','./autofill.js?v=5.10.1','./batch.js?v=5.10.1','./tracking.js?v=5.10.1','./accounts.js?v=5.10.1','./auth.js?v=5.10.1','./i18n.js?v=5.10.1','./lib/pdf.min.js?v=5.10.1','./lib/pdf.worker.min.js?v=5.10.1','./manifest.json','./icons/icon.svg'];
// Cache um a um com catch: um arquivo faltando (ex.: PNG que não vai no
// deploy do GitHub) não pode derrubar a instalação inteira do PWA.
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.all(ASSETS.map(a=>c.add(a).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))) .then(()=>self.clients.claim()))});
// clients.claim(): sem ele, a aba já aberta continuava sob o service worker
// antigo (com os arquivos antigos em cache) mesmo depois do deploy novo.
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{const copy=res.clone(); if(res.ok && e.request.url.startsWith(self.location.origin)) caches.open(CACHE).then(c=>c.put(e.request,copy)); return res;}).catch(err=>{ if(e.request.mode==='navigate') return caches.match('./index.html'); throw err; })));
});
