const CACHE='empregamatch-v5.4';
const ASSETS=['./','./index.html','./styles.css','./app.js','./autofill.js','./batch.js','./tracking.js','./accounts.js','./auth.js','./i18n.js','./lib/pdf.min.js','./lib/pdf.worker.min.js','./manifest.json','./icons/icon.svg','./icons/logo-empregamatch-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))) .then(()=>self.clients.claim()))});
// clients.claim(): sem ele, a aba já aberta continuava sob o service worker
// antigo (com os arquivos antigos em cache) mesmo depois do deploy novo.
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{const copy=res.clone(); if(res.ok && e.request.url.startsWith(self.location.origin)) caches.open(CACHE).then(c=>c.put(e.request,copy)); return res;}).catch(()=>caches.match('./index.html'))));
});
