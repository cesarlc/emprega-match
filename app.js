// EmpregaMatch — PWA 100% client-side. Dados ficam em localStorage.
// Fontes ao vivo sem chave: Arbeitnow + Remotive. LinkedIn/Indeed/Gupy bloqueiam raspagem — por isso há importação manual + links oficiais.
// Migração VagaMatch → EmpregaMatch (v4): quem já usava o app com o nome antigo
// mantém perfil, vagas, currículos e candidaturas — as chaves antigas
// 'vagamatch_*' são copiadas para 'empregamatch_*' na primeira abertura.
(function migrateVagaMatchKeys(){
  try{
    ['profile','jobs','tailored','apps','accounts','oauth','users','session','cookies','batch'].forEach(k=>{
      const oldK='vagamatch_'+k, newK='empregamatch_'+k;
      if(localStorage.getItem(newK)===null && localStorage.getItem(oldK)!==null) localStorage.setItem(newK, localStorage.getItem(oldK));
    });
  }catch(e){ /* localStorage indisponível — o app segue sem dados salvos */ }
})();
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const store = {
  get(k, d){ try{ return JSON.parse(localStorage.getItem(k)) ?? d }catch{ return d } },
  set(k, v){ localStorage.setItem(k, JSON.stringify(v)) }
};
let profile = store.get('empregamatch_profile', null);
let jobs = store.get('empregamatch_jobs', []);
let tailored = store.get('empregamatch_tailored', []);
let currentTailored = null;

const SKILLS = ["javascript","typescript","react","react native","node.js","node","python","java","c#","go","golang","php","ruby","aws","azure","gcp","google cloud","docker","kubernetes","sql","postgresql","mysql","mongodb","redis","git","github","gitlab","ci/cd","devops","terraform","linux","html","css","tailwind","next.js","vue","angular","graphql","rest","api rest","microserviços","microservices","agile","scrum","kanban","figma","jest","cypress","playwright","testing","tdd","machine learning","ia","inteligência artificial","llm","firebase","supabase","prisma","django","flask","spring","laravel","flutter","kotlin","swift","excel","power bi","inglês","english","liderança","comunicação"];

// Países suportados no filtro (código ISO + nomes em EN/PT para detectar o país
// a partir do texto da localização que as APIs devolvem, ex.: "Berlin, Germany").
const COUNTRIES = [
  {code:'BR', names:['Brazil','Brasil','Brasilien','Brésil','Brasile','Brazilië','Brazylia','Бразилия','ブラジル','巴西','البرازيل']},
  {code:'US', names:['USA','United States','Estados Unidos','EUA','États-Unis','Vereinigte Staaten','Stati Uniti','Verenigde Staten','Stany Zjednoczone','США','アメリカ','美国','الولايات المتحدة']},
  {code:'CA', names:['Canada','Canadá','Kanada','カナダ','加拿大','كندا']},
  {code:'GB', names:['United Kingdom','UK','Reino Unido','Royaume-Uni','Vereinigtes Königreich','Regno Unito','Verenigd Koninkrijk','Wielka Brytania','Великобритания','イギリス','英国','المملكة المتحدة']},
  {code:'DE', names:['Germany','Alemanha','Deutschland','Allemagne','Germania','Duitsland','Niemcy','Германия','ドイツ','德国','ألمانيا']},
  {code:'FR', names:['France','França','Francia','Frankreich','Frankrijk','Francja','Франция','フランス','法国','فرنسا']},
  {code:'ES', names:['Spain','Espanha','España','Espagne','Spanien','Spagna','Spanje','Hiszpania','Испания','スペイン','西班牙','إسبانيا']},
  {code:'IT', names:['Italy','Itália','Italia','Italien','Italië','Włochy','Италия','イタリア','意大利','إيطاليا']},
  {code:'NL', names:['Netherlands','Países Baixos','Holanda','Pays-Bas','Niederlande','Paesi Bassi','Nederland','Holandia','Нидерланды','オランダ','荷兰','هولندا']},
  {code:'PT', names:['Portugal','ポルトガル','葡萄牙','البرتغال']},
  {code:'IE', names:['Ireland','Irlanda','Irlande','Irland','Irlandia','Ирландия','アイルランド','爱尔兰','أيرلندا']},
  {code:'CH', names:['Switzerland','Suíça','Suiza','Suisse','Schweiz','Svizzera','Zwitserland','Szwajcaria','Швейцария','スイス','瑞士','سويسرا']},
  {code:'AT', names:['Austria','Áustria','Autriche','Österreich','Austria','Oostenrijk','Austria','Австрия','オーストリア','奥地利','النمسا']},
  {code:'BE', names:['Belgium','Bélgica','Bélgica','Belgique','Belgien','Belgio','België','Belgia','Бельгия','ベルギー','比利时','بلجيكا']},
  {code:'SE', names:['Sweden','Suécia','Suecia','Suède','Schweden','Svezia','Zweden','Szwecja','Швеция','スウェーデン','瑞典','السويد']},
  {code:'NO', names:['Norway','Noruega','Norvège','Norwegen','Norvegia','Noorwegen','Norwegia','Норвегия','ノルウェー','挪威','النرويج']},
  {code:'DK', names:['Denmark','Dinamarca','Danemark','Dänemark','Danimarca','Denemarken','Dania','Дания','デンマーク','丹麦','الدنمارك']},
  {code:'FI', names:['Finland','Finlândia','Finlandia','Finlande','Finnland','Finlandia','Finland','Finlandia','Финляндия','フィンランド','芬兰','فنلندا']},
  {code:'PL', names:['Poland','Polônia','Polonia','Pologne','Polen','Polonia','Polen','Polska','Польша','ポーランド','波兰','بولندا']},
  {code:'CZ', names:['Czech Republic','Czechia','República Tcheca','Tchéquie','Tschechien','Cechia','Tsjechië','Czechy','Чехия','チェコ','捷克','التشيك']},
  {code:'UA', names:['Ukraine','Ucrânia','Ucrania','Ukraine','Ukraine','Ucraina','Oekraïne','Ukraina','Украина','ウクライナ','乌克兰','أوكرانيا']},
  {code:'MX', names:['Mexico','México','Mexique','Mexiko','Messico','Mexico','Meksyk','Мексика','メキシコ','墨西哥','المكسيك']},
  {code:'AR', names:['Argentina','Argentine','Argentinien','Argentinië','Argentyna','Аргентина','アルゼンチン','阿根廷','الأرجنتين']},
  {code:'CO', names:['Colombia','Colômbia','Colombie','Kolumbien','Colombia','Columbia','Kolumbia','Колумбия','コロンビア','哥伦比亚','كولومبيا']},
  {code:'CL', names:['Chile','Chili','Chile','Chili','Cile','Chili','Chile','Чили','チリ','智利','تشيلي']},
  {code:'PE', names:['Peru','Peru','Pérou','Peru','Peru','Peru','Peru','Перу','ペルー','秘鲁','بيرو']},
  {code:'IN', names:['India','Índia','Inde','Indien','India','Indie','Индия','インド','印度','الهند']},
  {code:'JP', names:['Japan','Japão','Japón','Japon','Japan','Giappone','Japan','Japonia','Япония','日本','日本','اليابان']},
  {code:'CN', names:['China','Chine','China','Cina','China','Chiny','Китай','中国','中国','الصين']},
  {code:'KR', names:['South Korea','Coreia do Sul','Corea del Sur','Corée du Sud','Südkorea','Corea del Sud','Zuid-Korea','Korea Południowa','Южная Корея','韓国','韩国','كوريا الجنوبية']},
  {code:'AU', names:['Australia','Austrália','Australie','Australien','Australia','Australië','Australia','Австралия','オーストラリア','澳大利亚','أستراليا']},
  {code:'NZ', names:['New Zealand','Nova Zelândia','Nueva Zelanda','Nouvelle-Zélande','Neuseeland','Nuova Zelanda','Nieuw-Zeeland','Nowa Zelandia','Новая Зеландия','ニュージーランド','新西兰','نيوزيلندا']},
  {code:'IL', names:['Israel','Israël','Israel','Israele','Israël','Izrael','Израиль','イスラエル','以色列','إسرائيل']},
  {code:'AE', names:['United Arab Emirates','Emirados Árabes Unidos','Emiratos Árabes Unidos','Émirats arabes unis','Vereinigte Arabische Emirate','Emirati Arabi Uniti','Verenigde Arabische Emiraten','Zjednoczone Emiraty Arabskie','ОАЭ','アラブ首長国連邦','阿联酋','الإمارات العربية المتحدة']},
  {code:'ZA', names:['South Africa','África do Sul','Sudáfrica','Afrique du Sud','Südafrika','Sudafrica','Zuid-Afrika','Południowa Afryka','ЮАР','南アフリカ','南非','جنوب أفريقيا']},
];
// Detecta o país (código ISO) a partir do texto da localização da vaga.
// "Berlin, Germany" -> DE; "São Paulo, Brasil" -> BR; "Remote" / "Worldwide" -> null (global).
function detectCountry(location){
  const text = (' ' + (location || '') + ' ').toLowerCase();
  for (const c of COUNTRIES) {
    for (const n of c.names) {
      const name = n.toLowerCase();
      if (name.length < 3) continue;
      if (text.includes(name)) return c.code;
    }
  }
  return null;
}
window.detectCountry = detectCountry;
function jobCountry(job){ return job.country || detectCountry(job.location) || null; }
window.jobCountry = jobCountry;
// Vaga internacional = país conhecido e diferente do Brasil.
function isInternationalJob(job){ const c = jobCountry(job); return !!c && c !== 'BR'; }
window.isInternationalJob = isInternationalJob;
// Normaliza tipo de trabalho e tipo de vaga vindos das APIs.
function normalizeWorkType(job){
  const hay = ((job.location || '') + ' ' + (job.job_types || job.job_type || '') + ' ' + (job.title || '')).toLowerCase();
  if (/hybrid|híbrido/.test(hay)) return 'hybrid';
  if (job.remote === true || /remote|remoto|home office/.test(hay)) return 'remote';
  return 'onsite';
}
function normalizeJobType(job){
  const types = (job.job_types || job.job_type || '').toString().toLowerCase();
  const title = (job.title || '').toLowerCase();
  if (/intern/.test(types) || /\bintern\b|estagi[áa]ri/.test(title)) return 'internship';
  if (/part/.test(types) || /part[- ]time|meio per[íi]odo/.test(title)) return 'part_time';
  if (/contract|freelance|pj/.test(types) || /freelance|contractor|\bpj\b/.test(title)) return (types.includes('freelance') || title.includes('freelance')) ? 'freelance' : 'contract';
  if (/full/.test(types)) return 'full_time';
  return '';
}
const SAMPLE_JOBS = [
  {id:'s1', title:'Desenvolvedor Full-Stack React + Node (Pleno)', company:'Startup de SaaS — São Paulo / Remoto', location:'São Paulo, SP — Remoto', remote:true, country:'BR', workType:'remote', jobType:'full_time', source:'Exemplo BR', url:'https://www.linkedin.com/jobs/search/?keywords=Desenvolvedor%20Full-Stack', posted:'Exemplo', description:'Buscamos dev Full-Stack com React, TypeScript, Node.js, PostgreSQL, AWS e Docker. Experiência com APIs REST, testes com Jest e CI/CD. Diferencial: Next.js e microserviços. Regime remoto, salário a combinar.'},
  {id:'s2', title:'Desenvolvedor Front-End React', company:'E-commerce — Remoto', location:'Remoto — Brasil', remote:true, country:'BR', workType:'remote', jobType:'full_time', source:'Exemplo BR', url:'https://www.gupy.io/', posted:'Exemplo', description:'Vaga Front-End React com TypeScript, Tailwind, Next.js, testes com Cypress e consumo de APIs REST e GraphQL. Desejável Figma e experiência com performance web.'},
  {id:'s3', title:'Desenvolvedor Back-End Python', company:'Fintech — São Paulo / Híbrido', location:'São Paulo, SP — Híbrido', remote:false, country:'BR', workType:'hybrid', jobType:'full_time', source:'Exemplo BR', url:'https://www.infojobs.com.br/', posted:'Exemplo', description:'Back-End Python com Django ou Flask, PostgreSQL, Docker, AWS, testes automatizados e metodologias ágeis Scrum. Experiência com microsserviços e filas é diferencial.'},
  {id:'s4', title:'Desenvolvedor Mobile Flutter', company:'App de delivery — Remoto', location:'Remoto — Brasil', remote:true, country:'BR', workType:'remote', jobType:'full_time', source:'Exemplo BR', url:'https://www.catho.com.br/', posted:'Exemplo', description:'Flutter, Dart, Firebase, Git, consumo de APIs REST, publicação em lojas. Diferencial: React Native e testes.'},
  {id:'s5', title:'Senior Frontend Engineer (React)', company:'Tech Startup — Berlin, Germany', location:'Berlin, Germany', remote:false, country:'DE', workType:'onsite', jobType:'full_time', source:'Exemplo INT', url:'https://www.linkedin.com/jobs/search/?keywords=Frontend%20Engineer', posted:'Exemplo', description:'Frontend Engineer with React, TypeScript, Next.js and GraphQL. Experience with CI/CD, testing with Jest and Cypress, and performance optimization. English required, German is a plus.'},
  {id:'s6', title:'Remote Backend Engineer (Node.js)', company:'Global SaaS — United States (Remote)', location:'Remote — United States', remote:true, country:'US', workType:'remote', jobType:'contract', source:'Exemplo INT', url:'https://www.linkedin.com/jobs/search/?keywords=Backend%20Engineer', posted:'Exemplo', description:'Remote Backend Engineer with Node.js, PostgreSQL, AWS and Docker. Contract role, worldwide applicants welcome. Experience with microservices and REST APIs.'}
];

// ---------- Tabs ----------
$$('.tab').forEach(b=>b.addEventListener('click',()=>{
  $$('.tab').forEach(x=>x.classList.remove('active')); b.classList.add('active');
  $$('.panel').forEach(p=>p.classList.remove('active'));
  document.getElementById('tab-'+b.dataset.tab).classList.add('active');
}));

// ---------- PWA install + SW ----------
let deferredPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault(); deferredPrompt=e; $('#installBtn').hidden=false;});
$('#installBtn').addEventListener('click',async()=>{ if(!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt=null; $('#installBtn').hidden=true; });
if('serviceWorker' in navigator){ window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{})); }

// ---------- Perfil ----------
function fillProfileForm(p){
  if(!p) return;
  $('#fName').value=p.name||''; $('#fTitle').value=p.title||''; $('#fEmail').value=p.email||''; $('#fPhone').value=p.phone||'';
  $('#fLocation').value=p.location||''; $('#fSummary').value=p.summary||''; $('#fExperience').value=(p.experience||[]).join('\n');
  $('#fSkills').value=(p.skills||[]).join(', '); $('#fEducation').value=p.education||''; $('#fLinks').value=p.links||'';
  $('#resumeText').value=p.rawText||''; $('#linkedinUrl').value=p.linkedin||'';
  const ans=p.answers||{}; $('#aSalary').value=ans.salary||''; $('#aEnglish').value=ans.english||''; $('#aAvailability').value=ans.availability||''; $('#aNotice').value=ans.notice||''; $('#aRelocate').value=ans.relocate||'';
  const av=$('#profileAvatar'); if(av){ av.onerror=()=>{ av.hidden=true; }; if(p.photo){ av.src=p.photo; av.hidden=false; } else { av.hidden=true; av.removeAttribute('src'); } }
}
function readProfileForm(){
  return { name:$('#fName').value.trim(), title:$('#fTitle').value.trim(), email:$('#fEmail').value.trim(), phone:$('#fPhone').value.trim(), location:$('#fLocation').value.trim(), summary:$('#fSummary').value.trim(), experience:$('#fExperience').value.split('\n').map(s=>s.trim()).filter(Boolean), skills:$('#fSkills').value.split(',').map(s=>s.trim()).filter(Boolean), education:$('#fEducation').value.trim(), links:$('#fLinks').value.trim(), rawText:$('#resumeText').value.trim(), linkedin:$('#linkedinUrl').value.trim(), photo:(profile&&profile.photo)||'', answers:{salary:$('#aSalary').value.trim(),english:$('#aEnglish').value.trim(),availability:$('#aAvailability').value.trim(),notice:$('#aNotice').value.trim(),relocate:$('#aRelocate').value.trim()}, updatedAt:new Date().toISOString() };
}
$('#saveProfileBtn').addEventListener('click',()=>{
  profile=readProfileForm(); store.set('empregamatch_profile',profile);
  $('#profileStatus').textContent=(typeof t==='function'?t('profileSaved'):'Perfil salvo no seu navegador. Agora busque uma vaga na aba 2.');
});
$('#clearProfileBtn').addEventListener('click',()=>{ if(confirm('Limpar perfil salvo?')){ profile=null; localStorage.removeItem('empregamatch_profile'); location.reload(); }});
$('#loadSampleBtn').addEventListener('click',()=>{
  const sample={name:'Cesar — Desenvolvedor de Software', title:'Desenvolvedor Full-Stack | React • Node • Python', email:'cesar@email.com', phone:'(11) 99999-9999', location:'São Paulo, SP — remoto / híbrido', summary:'Desenvolvedor full-stack com experiência em produtos SaaS, APIs REST e front-end em React. Foco em entregar produto rápido, com testes e boa experiência do usuário.', experience:['Desenvolvedor Full-Stack | Startup SaaS | 2023–2026 | Construí dashboards em React + Node e reduzi tempo de carregamento em 35%','Desenvolvedor Front-End | Agência digital | 2021–2023 | Entreguei 12 sites e landing pages em React e Next.js com foco em conversão','Freelancer — Empreendedor | 2020–2021 | Criei MVPs para clientes, do levantamento de requisitos ao deploy na AWS'], skills:['JavaScript','TypeScript','React','Next.js','Node.js','Python','PostgreSQL','AWS','Docker','Git','Jest','REST'], education:'Ciência da Computação — Universidade X, 2020', links:'github.com/cesar-dev — cesar.dev', rawText:'Cesar, Desenvolvedor Full-Stack, React, Node, Python, AWS, Docker.', linkedin:''};
  profile=sample; store.set('empregamatch_profile',sample); fillProfileForm(sample);
  $('#profileStatus').textContent='Exemplo carregado. Edite com seus dados reais e clique em Salvar perfil.';
});

// PDF — pdf.js via CDN
// pdf.js é local (lib/) — o PWA é offline-first e não pode depender de CDN
// para ler o currículo em PDF. Antes vinha do cdnjs e falhava offline.
if(window.pdfjsLib){ pdfjsLib.GlobalWorkerOptions.workerSrc='./lib/pdf.worker.min.js?v=5.11.0'; }
async function extractPdf(file){
  $('#pdfStatus').textContent='Lendo PDF...';
  try{
    const buf=await file.arrayBuffer();
    const pdf=await pdfjsLib.getDocument({data:buf}).promise;
    let text='';
    // Preserva as quebras de linha do PDF (item.hasEOL): juntar tudo com
    // espaço virava uma linha só e o parser do autofill não achava nome,
    // título, experiências etc. — os testes do Playwright pegaram isto.
    for(let i=1;i<=pdf.numPages;i++){ const page=await pdf.getPage(i); const c=await page.getTextContent(); text+=c.items.map(it=>it.str+(it.hasEOL?'\n':' ')).join('')+'\n'; }
    $('#resumeText').value=text.slice(0,12000);
    $('#pdfStatus').textContent=`PDF lido: ${pdf.numPages} página(s), ${text.length} caracteres. Preenchendo o perfil automaticamente...`;
    // Preenchimento automático (autofill.js): nome, título, e-mail, telefone,
    // localização, resumo, experiências, habilidades e formação — sem digitar.
    if(typeof autoFillFromText==='function') autoFillFromText(text, 'PDF');
    else $('#pdfStatus').textContent=`PDF lido: ${pdf.numPages} página(s). Revise e clique em Salvar perfil.`;
  }catch(e){ $('#pdfStatus').textContent='Não consegui ler este PDF. Tente colar o texto manualmente no campo ao lado.'; }
}
$('#pdfInput').addEventListener('change',e=>{ if(e.target.files[0]) extractPdf(e.target.files[0]); });
const drop=$('#pdfDrop');
drop.addEventListener('dragover',e=>{e.preventDefault(); drop.style.background='#ccfbf1';});
drop.addEventListener('drop',e=>{e.preventDefault(); drop.style.background=''; const f=e.dataTransfer.files[0]; if(f) extractPdf(f);});
drop.addEventListener('click',()=>$('#pdfInput').click());

// Backup / restore
$('#exportDataBtn').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify({profile,jobs,tailored},null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='empregamatch-backup.json'; a.click();
});
$('#importDataInput').addEventListener('change',async e=>{
  const f=e.target.files[0]; if(!f) return;
  const data=JSON.parse(await f.text());
  if(data.profile){profile=data.profile; store.set('empregamatch_profile',profile); fillProfileForm(profile);}
  if(data.jobs){jobs=data.jobs; store.set('empregamatch_jobs',jobs); renderJobs();}
  if(data.tailored){tailored=data.tailored; store.set('empregamatch_tailored',tailored); renderTailored();}
  alert('Backup restaurado.');
});

// ---------- Busca de vagas ----------
// As APIs gratuitas não filtram pelo cargo de verdade: a Arbeitnow ignora o
// ?search= e devolve as vagas mais recentes (buscar "scrum master" trazia
// Social Media Expert e Werkstudent). Quem garante que o resultado tem a
// ver com o cargo digitado é este filtro pelo TÍTULO da vaga.
const ROLE_FAMILIES=[
  ['developer','desenvolvedor','desenvolvedora','programador','programadora','software engineer','engenheiro de software','engenheira de software'],
];
// Scrum Master ≈ Agile Coach / Agile Master / Agile Lead — mas "Agile Test
// Engineer" não é cargo de agilidade, então a família ágil exige o papel junto.
const AGILE_QUERY=/scrum|agil/;
const AGILE_TITLE=/scrum|agil\w*\s+(coach|master|lead|delivery)|(coach|master|lead)\s+agil/;
function normText(s){ return (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
// 3 = frase exata no título, 2 = todas as palavras no título,
// 1 = cargo equivalente (mesma família), 0 = sem relação com a busca.
function titleRelevance(title,q){
  const t=normText(title), query=normText(q).trim();
  if(!query) return 1;
  if(t.includes(query)) return 3;
  const stop=new Set(['de','da','do','das','dos','e','ou','the','and','for','com','em','a','o']);
  const words=query.split(/\s+/).filter(w=>w.length>=2&&!stop.has(w));
  if(words.length&&words.every(w=>t.includes(w))) return 2;
  if(AGILE_QUERY.test(query)&&AGILE_TITLE.test(t)) return 1;
  for(const fam of ROLE_FAMILIES){
    const f=fam.map(normText);
    if(f.some(x=>query.includes(x))&&f.some(x=>t.includes(x))) return 1;
  }
  return 0;
}
// Descrição vem em HTML ou com entidades escapadas (&lt;div...&gt;):
// decodifica, tira as tags e normaliza os espaços.
function cleanDescription(html){
  const ta=document.createElement('textarea');
  ta.innerHTML=html||'';
  return ta.value.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,2000);
}
// Arbeitnow manda created_at em segundos Unix: new Date(segundos) cai em 1970.
function formatPosted(v){
  if(!v) return '';
  const d=typeof v==='number'?new Date(v<1e12?v*1000:v):new Date(v);
  return isNaN(d)?'':d.toLocaleDateString('pt-BR');
}
function normalizeArbeitnow(d){
  return (d.data||[]).map(j=>{
    const job={id:'an-'+j.slug, title:j.title, company:j.company_name, location:j.location||'Remoto', remote:/remote/i.test(j.location||'')||/remote/i.test(j.job_types||''), source:'Arbeitnow', url:j.url, posted:formatPosted(j.created_at), description:cleanDescription(j.description), job_types:(j.job_types||[]).join(' ')};
    job.country=detectCountry(job.location); job.workType=normalizeWorkType(job); job.jobType=normalizeJobType(job);
    return job;
  });
}
function normalizeRemotive(d){
  return (d.jobs||[]).map(j=>{
    const job={id:'rm-'+j.id, title:j.title, company:j.company_name, location:j.candidate_required_location||'Remoto', remote:true, source:'Remotive', url:j.url, posted:formatPosted(j.publication_date), description:cleanDescription(j.description), job_type:j.job_type||''};
    job.country=detectCountry(job.location); job.workType=normalizeWorkType(job); job.jobType=normalizeJobType(job);
    return job;
  });
}
function normalizeJobicy(d){
  return (d.jobs||[]).map(j=>{
    const job={id:'jb-'+j.id, title:j.jobTitle, company:j.companyName, location:j.jobGeo||'Remoto', remote:true, source:'Jobicy', url:j.url, posted:formatPosted(j.pubDate), description:cleanDescription(j.jobDescription||j.jobExcerpt), job_type:(j.jobType||[]).join(' ')};
    job.country=detectCountry(job.location); job.workType=normalizeWorkType(job); job.jobType=normalizeJobType(job);
    return job;
  });
}
// Preenche o seletor de país e liga/desliga conforme o toggle internacional.
function populateCountrySelect(){
  const sel=document.getElementById('qCountry'); if(!sel) return;
  const all=(typeof t==='function'?t('allCountries'):'Todos os países');
  sel.innerHTML=`<option value="all">${all}</option>`+COUNTRIES.map(c=>`<option value="${c.code}">${c.names[0]}</option>`).join('');
}
function updateInternationalUI(){
  const on=document.getElementById('qInternational')?.checked;
  const sel=document.getElementById('qCountry'); if(sel) sel.disabled=!on;
}
document.getElementById('qInternational')?.addEventListener('change',updateInternationalUI);
populateCountrySelect(); updateInternationalUI();
// Compatibilidade vaga × perfil: % das habilidades do perfil citadas na vaga.
function matchScore(job){
  if(!profile||!Array.isArray(profile.skills)||!profile.skills.length) return null;
  const hay=normText((job.title||'')+' '+(job.description||''));
  const skills=profile.skills.map(s=>normText(s)).filter(s=>s.length>=2);
  if(!skills.length) return null;
  return Math.round(skills.filter(s=>hay.includes(s)).length/skills.length*100);
}
function locationMatches(job,loc){
  const query=normText(loc).trim(); if(!query) return true;
  if(/remoto|remote/.test(query)) return (job.workType||normalizeWorkType(job))==='remote';
  const code=detectCountry(loc);
  if(code) return jobCountry(job)===code || !jobCountry(job);
  const where=normText(job.location||'');
  const terms=query.split(/[\s,]+/).filter(w=>w.length>=3);
  if(terms.length&&terms.every(w=>where.includes(w))) return true;
  return !jobCountry(job); // vaga remota global pode ser feita de qualquer lugar
}
async function searchJobs(){
  const q=($('#qTitle').value||'').trim(); // vazio = navegar sem filtro de título
  const apiQ=q||'developer';
  const loc=$('#qLocation').value.trim();
  const workType=$('#qWorkType').value;
  const jobType=$('#qJobType').value;
  const src=$('#qSource').value;
  const international=document.getElementById('qInternational')?.checked;
  const country=document.getElementById('qCountry')?.value||'all';
  $('#searchStatus').textContent=(typeof t==='function'?t('searching'):'Buscando...');
  let results=[];
  const tryFetch=async(url,fn)=>{ try{ const r=await fetch(url); if(!r.ok) throw 0; return fn(await r.json()); }catch{ return []; } };
  // Com backend no ar, ele agrega 7 fontes (incl. vagas BR do GitHub) com
  // cache. Sem backend (hospedagem estática), busca direto nas APIs.
  let backendJobs=null;
  if(src==='all'){
    try{
      const r=await fetch('/api/jobs?q='+encodeURIComponent(apiQ));
      if(r.ok){ const d=await r.json(); if(d.ok&&Array.isArray(d.jobs)&&d.jobs.length) backendJobs=d.jobs; }
    }catch(e){ /* sem backend — segue para as APIs diretas */ }
  }
  if(backendJobs){
    results=backendJobs.map(j=>{ j.country=detectCountry(j.location); j.workType=normalizeWorkType(j); j.jobType=normalizeJobType(j); return j; });
  }
  const fetches=[];
  if(!backendJobs&&(src==='all'||src==='arbeitnow')) fetches.push(tryFetch(`https://www.arbeitnow.com/api/job-board-api?search=${encodeURIComponent(apiQ)}`,normalizeArbeitnow));
  if(!backendJobs&&(src==='all'||src==='remotive')) fetches.push(tryFetch(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(apiQ)}&limit=50`,normalizeRemotive));
  if(!backendJobs&&(src==='all'||src==='jobicy')){
    // Jobicy busca por tag de uma palavra; cargo ágil também busca "agile".
    const tag=normText(apiQ).split(/\s+/)[0];
    fetches.push(tryFetch(`https://jobicy.com/api/v2/remote-jobs?count=50&tag=${encodeURIComponent(tag)}`,normalizeJobicy));
    if(tag!=='agile'&&AGILE_QUERY.test(normText(apiQ))) fetches.push(tryFetch('https://jobicy.com/api/v2/remote-jobs?count=50&tag=agile',normalizeJobicy));
  }
  results=results.concat(...await Promise.all(fetches));
  // Só fica vaga cujo TÍTULO tem a ver com o cargo buscado (ou cargo equivalente).
  const seen=new Set();
  results=results.filter(j=>{ if(seen.has(j.id)) return false; seen.add(j.id); j._rel=q?titleRelevance(j.title,q):1; return j._rel>0; });
  // filtros locais: localização, tipo de trabalho, tipo de vaga
  if(loc) results=results.filter(j=>locationMatches(j,loc));
  if(workType) results=results.filter(j=>(j.workType||normalizeWorkType(j))===workType);
  if(jobType) results=results.filter(j=>(j.jobType||normalizeJobType(j))===jobType);
  // internacional: sem o toggle, só vagas do Brasil; com ele, todos os países
  // (ou só o país escolhido). Vaga remota "global" (sem país) vale para os dois.
  const keepCountry=j=>{
    const c=jobCountry(j);
    if(!international) return !c || c==='BR';
    if(country==='all') return true;
    return !c || c===country;
  };
  results=results.filter(keepCountry);
  // exemplos sempre como complemento, para o demo funcionar offline
  const samples=SAMPLE_JOBS.map(j=>({...j,_rel:q?titleRelevance(j.title,q):1})).filter(j=>j._rel>0);
  const samplesFiltered=samples.filter(j=>{ if(loc && !locationMatches(j,loc)) return false; if(workType && (j.workType||'')!==workType) return false; if(jobType && (j.jobType||'')!==jobType) return false; return keepCountry(j); });
  if(src==='sample'){ results=samplesFiltered; }
  else { results=[...results, ...samplesFiltered.filter(s=>!results.some(r=>r.title===s.title))]; }
  results.forEach(j=>{ j._match=matchScore(j); });
  results.sort((a,b)=>((b._rel||0)-(a._rel||0))||((b._match||0)-(a._match||0))); // título primeiro, compatibilidade depois
  jobs=results.slice(0,30); store.set('empregamatch_jobs',jobs);
  const tr2=k=>(typeof t==='function'?t(k):k);
  const activeFilters=[q&&`"${q}"`,loc,workType&&tr2(workTypeLabel(workType)),jobType&&tr2(jobTypeLabel(jobType)),international&&country!=='all'&&country,international&&country==='all'&&tr2('qInternational')].filter(Boolean);
  const filtersNote=activeFilters.length?` • ${tr2('filtersLabel')}: ${activeFilters.join(', ')}`:'';
  $('#searchStatus').textContent=jobs.length?`${jobs.length} ${(typeof t==='function'?t('searchStatusFound'):'vagas encontradas')}${filtersNote}.`:(typeof t==='function'?t('noResults'):'Nenhuma vaga encontrada. Tente um termo mais amplo, como “developer” ou “React”.');
  renderJobs();
}
$('#searchBtn').addEventListener('click',searchJobs);
$('#openSitesBtn').addEventListener('click',()=>{
  const q=encodeURIComponent($('#qTitle').value||'Desenvolvedor');
  window.open(`https://www.linkedin.com/jobs/search/?keywords=${q}`,'_blank');
  window.open(`https://www.indeed.com.br/jobs?q=${q}`,'_blank');
  window.open(`https://www.gupy.io/candidatos/vagas?q=${q}`,'_blank');
});
$('#addManualBtn').addEventListener('click',()=>{
  const t=$('#mTitle').value.trim(); if(!t){ alert('Informe ao menos o título da vaga.'); return; }
  const manualCountry=($('#mCountry').value||'').trim();
  const job={id:'manual-'+Date.now(), title:t, company:$('#mCompany').value.trim()||'Empresa não informada', location:manualCountry||'—', remote:false, country:detectCountry(manualCountry)||'BR', source:'Manual (colada por você)', url:$('#mUrl').value.trim()||'', posted:'Hoje', description:$('#mDesc').value.trim()};
  job.workType=normalizeWorkType(job); job.jobType=normalizeJobType(job);
  jobs=[job,...jobs]; store.set('empregamatch_jobs',jobs); renderJobs();
  $('#mTitle').value=''; $('#mCompany').value=''; $('#mUrl').value=''; $('#mDesc').value=''; $('#mCountry').value='';
  document.getElementById('resultsTitle').scrollIntoView({behavior:'smooth'});
});

function esc(s){ return (s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function workTypeLabel(wt){ return {remote:'workRemote', hybrid:'workHybrid', onsite:'workOnsite'}[wt] || 'workAny'; }
function jobTypeLabel(jt){ return {full_time:'jobFull', part_time:'jobPart', contract:'jobContract', internship:'jobInternship', freelance:'jobFreelance'}[jt] || 'jobAny'; }
function renderJobs(){
  const el=$('#jobsList');
  const tr=k=>(typeof t==='function'?t(k):k);
  if(!jobs.length){ el.innerHTML=`<p class="muted">${tr('noJobs')}</p>`; return; }
  el.innerHTML=jobs.map(j=>{
    const t=tailored.find(x=>x.jobId===j.id);
    const checked=(typeof batchSelected!=='undefined' && batchSelected.has(j.id))?'checked':'';
    const c=jobCountry(j);
    const m=(typeof matchScore==='function')?matchScore(j):null;
    const badges=[m!==null?`<span class="tag match">${tr('matchLabel')} ${m}%</span>`:'', c?`<span class="tag">${esc(c)}</span>`:'', j.workType?`<span class="tag">${tr(workTypeLabel(j.workType))}</span>`:'', j.jobType?`<span class="tag">${tr(jobTypeLabel(j.jobType))}</span>`:''].filter(Boolean).join('');
    return `
    <article class="job">
      <label class="batch-select"><input type="checkbox" ${checked} onchange="toggleBatchSelect('${j.id}', this.checked)"> ${tr('selectForBatch')}</label>
      <h3>${esc(j.title)}</h3>
      <div class="muted">${esc(j.company)} • ${esc(j.location)} • ${esc(j.source)} ${j.posted?('• '+esc(j.posted)):''}</div>
      ${badges?`<div class="tags">${badges}</div>`:''}
      ${t?`<div class="muted"><span class="material-symbols-rounded">check_circle</span> ${tr('tailoredForJob')} — ${tr('atsScore')} <b>${t.score}%</b> • ${esc(t.createdAt)}</div>`:''}
      <p>${esc((j.description||'').slice(0,300))}${(j.description||'').length>300?'…':''}</p>
      <div class="row">
        <button class="btn primary" onclick="tailorFor('${j.id}')"><span class="material-symbols-rounded">auto_awesome</span> ${tr('generateTailored')}</button>
        <button class="btn" onclick="applyAssisted('${j.id}')"><span class="material-symbols-rounded">rocket_launch</span> ${tr('applyAssisted')}</button>
        ${j.url?`<a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">${tr('openOriginal')} ↗</a>`:''}
        <button class="btn" onclick="copyJob('${j.id}')">${tr('copyDescription')}</button>
        <button class="btn" onclick="copyAnswers()">${tr('copyAnswers')}</button>
      </div>
    </article>`;
  }).join('');
  if(typeof updateBatchUI==='function') updateBatchUI();
}
window.copyJob=id=>{ const j=jobs.find(x=>x.id===id); if(j) navigator.clipboard.writeText(`${j.title} — ${j.company}\n${j.url}\n\n${j.description}`); };
// Respostas prontas para as perguntas de triagem (preenchidas uma vez no perfil).
window.copyAnswers=()=>{
  const tr=k=>(typeof t==='function'?t(k):k);
  const a=(profile&&profile.answers)||{};
  const lines=[[tr('answerSalary'),a.salary],[tr('answerEnglish'),a.english],[tr('answerAvailability'),a.availability],[tr('answerNotice'),a.notice],[tr('answerRelocate'),a.relocate]]
    .filter(([,v])=>v&&String(v).trim()).map(([k,v])=>`${k}: ${v}`);
  if(!lines.length){ alert(tr('answersEmpty')); return; }
  navigator.clipboard.writeText(lines.join('\n'));
  alert(tr('answersCopied'));
};

// ---------- Motor de adaptação ----------
function extractKeywords(text){
  const low=(text||'').toLowerCase();
  return SKILLS.filter(s=>low.includes(s));
}
function atsScore(job){
  if(!profile) return {score:0, matched:[], missing:[]};
  const jobKeys=extractKeywords(job.description+' '+job.title);
  const profText=((profile.skills||[]).join(' ')+' '+(profile.rawText||'')+' '+(profile.experience||[]).join(' ')+' '+(profile.summary||'')).toLowerCase();
  const matched=jobKeys.filter(k=>profText.includes(k));
  const missing=jobKeys.filter(k=>!profText.includes(k));
  const score=jobKeys.length?Math.round(matched.length/jobKeys.length*100):50;
  return {score, matched, missing, jobKeys};
}
// Gera UM currículo sob medida para UMA vaga específica — nunca um currículo
// genérico reutilizado para todas. Cada chamada cruza as palavras-chave
// daquela vaga com o perfil, reordena as experiências e reescreve o resumo
// só para ela. Usado pelo botão individual e pelo modo lote (batch.js).
// IDIOMA DO CURRÍCULO: se a vaga é de outro país (não Brasil), o resumo e a
// carta saem em INGLÊS — é o idioma que o recrutador de lá espera. O conteúdo
// do seu perfil (experiências, formação) é usado como você escreveu; os textos
// gerados (resumo adaptado, carta e títulos) saem no idioma da vaga.
function buildTailoredForJob(job){
  const {score, matched, missing, jobKeys}=atsScore(job);
  const topSkills=matched.slice(0,6);
  const en=isInternationalJob(job);
  const summary=en
    ? `${profile.title||'Professional'} with experience in ${topSkills.join(', ')||'software development'}, applying for the ${job.title} role at ${job.company}. Proven track record delivering results with ${topSkills.slice(0,3).join(', ')||'agile practices and data-driven decisions'}.`
    : `${profile.title||'Profissional'} com experiência em ${topSkills.join(', ')||'desenvolvimento de software'}, buscando a vaga de ${job.title} na ${job.company}. ${profile.summary||''}`.slice(0,600);
  // reordena experiências: as que contêm palavras da vaga primeiro
  const jobLow=(job.description+' '+job.title).toLowerCase();
  const exp=[...(profile.experience||[])].sort((a,b)=>{
    const sa=SKILLS.filter(s=>a.toLowerCase().includes(s) && jobLow.includes(s)).length;
    const sb=SKILLS.filter(s=>b.toLowerCase().includes(s) && jobLow.includes(s)).length;
    return sb-sa;
  });
  return {id:'t-'+Date.now()+'-'+job.id, jobId:job.id, jobTitle:job.title, company:job.company, url:job.url, score, matched, missing, jobKeys, summary, experience:exp, locale:en?'en':'pt', createdAt:new Date().toLocaleString('pt-BR')};
}
window.buildTailoredForJob=buildTailoredForJob;
function buildCoverLetter(t){
  const p=profile;
  if(t.locale==='en'){
    return `Dear ${t.company} team,

My name is ${p.name||''} and I am applying for the ${t.jobTitle} position.
${t.summary}

My most relevant experience for this role includes: ${(t.experience[0]||'').slice(0,200)}
I am proficient in ${t.matched.slice(0,5).join(', ')||'software development'} and ready to contribute from day one.

Thank you for your consideration.
${p.name||''} — ${p.email||''} — ${p.phone||''}`;
  }
  return `Olá, equipe ${t.company},

Meu nome é ${p.name||''} e estou me candidatando à vaga de ${t.jobTitle}.
${t.summary}

Minhas experiências mais relevantes para esta vaga incluem: ${(t.experience[0]||'').slice(0,200)}
Tenho domínio em ${t.matched.slice(0,5).join(', ')||'desenvolvimento de software'} e estou pronto(a) para contribuir desde a primeira semana.

Obrigado(a) pela consideração.
${p.name||''} — ${p.email||''} — ${p.phone||''}`;
}
window.buildCoverLetter=buildCoverLetter;
// Texto completo do currículo sob medida DESTA vaga (para copiar na candidatura assistida).
window.tailoredCopyText=function(jobId){
  const job=jobs.find(x=>x.id===jobId);
  const t=tailored.find(x=>x.jobId===jobId);
  if(!job) return '';
  if(!t) return `Vaga: ${job.title} — ${job.company}`;
  if(t.locale==='en') return `Tailored résumé — ${t.jobTitle} (${t.company}) — ATS score ${t.score}%\n\nSummary: ${t.summary}\n\nSkills matching this job: ${t.matched.join(', ')||'—'}\n\nExperience (reordered for this job):\n${t.experience.map(e=>'- '+e).join('\n')}\n\nCover letter:\n${buildCoverLetter(t)}`;
  return `Currículo sob medida — ${t.jobTitle} (${t.company}) — Nota ATS ${t.score}%\n\nResumo: ${t.summary}\n\nHabilidades que batem com esta vaga: ${t.matched.join(', ')||'—'}\n\nExperiência (reordenada para esta vaga):\n${t.experience.map(e=>'- '+e).join('\n')}\n\nCarta de apresentação:\n${buildCoverLetter(t)}`;
};
window.tailorFor=id=>{
  const job=jobs.find(x=>x.id===id); if(!job) return;
  if(!profile || (!profile.name && !profile.rawText)){
    alert('Primeiro salve seu perfil na aba 1 — envie o PDF ou preencha o formulário.');
    document.querySelector('[data-tab="perfil"]').click(); return;
  }
  const item=buildTailoredForJob(job);
  tailored=[item,...tailored.filter(t=>t.jobId!==job.id)];
  if(typeof upsertApplication==='function') upsertApplication(job,'Currículo gerado');
  store.set('empregamatch_tailored',tailored);
  renderTailored();
  showPreview(item);
  document.querySelector('[data-tab="sobmedida"]').click();
};
function renderTailored(){
  $('#tailoredCount').textContent=tailored.length;
  const el=$('#tailoredList');
  const tr=k=>(typeof t==='function'?t(k):k);
  if(!tailored.length){ el.innerHTML=`<p class="muted">${tr('noTailored')}</p>`; return; }
  el.innerHTML=tailored.map(t=>{
    const cls=t.score>=70?'good':t.score>=40?'mid':'low';
    return `<article class="job">
      <h3>${esc(t.jobTitle)} — ${esc(t.company)}</h3>
      <div>${tr('atsScore')}: <span class="score ${cls}">${t.score}%</span> • ${tr('generatedAt')} ${esc(t.createdAt)}${t.locale==='en'?' • English':''}</div>
      <div class="tags">${t.matched.map(m=>`<span class="tag"><span class="material-symbols-rounded">check</span> ${esc(m)}</span>`).join('')}${t.missing.slice(0,6).map(m=>`<span class="tag miss">falta: ${esc(m)}</span>`).join('')}</div>
      ${t.missing.length?`<p class="muted">${tr('missingForAts')}: <b>${esc(t.missing.slice(0,5).join(', '))}</b> — só adicione o que você realmente sabe.</p>`:''}
      <div class="row"><button class="btn primary" onclick="showPreviewById('${t.id}')">Ver currículo</button>${t.url?`<a class="btn" href="${esc(t.url)}" target="_blank" rel="noopener">Abrir vaga ↗</a>`:''}</div>
    </article>`;
  }).join('');
}
window.showPreviewById=id=>{ const t=tailored.find(x=>x.id===id); if(t) showPreview(t); };
function showPreview(t){
  currentTailored=t;
  const tr=k=>(typeof window.t==='function'?window.t(k):k);
  $('#resumePreview').hidden=false;
  // O título da prévia é o título do documento gerado — vai no idioma do
  // currículo (inglês quando a vaga é internacional), não no idioma da UI.
  $('#previewTitle').textContent=`${t.locale==='en'?'Tailored résumé':tr('resumePreviewTitle')} — ${t.jobTitle}`;
  $('#previewMeta').textContent=`${t.company} • ${tr('atsScore')} ${t.score}% • ${tr('generatedAt')} ${t.createdAt}${t.locale==='en'?' • English':''}`;
  const p=profile;
  // Títulos da prévia no idioma do currículo (inglês quando a vaga é internacional).
  const h = t.locale==='en'
    ? {summary:'Summary — tailored for this job', skills:'Skills matching this job', exp:'Experience — reordered by relevance', edu:'Education'}
    : {summary:tr('summaryHeading'), skills:tr('skillsHeading'), exp:tr('experienceHeading'), edu:tr('educationHeading')};
  $('#previewBody').innerHTML=`
    <h2>${esc(p.name||'Seu nome')}</h2>
    <div class="muted">${esc(p.title||'')} • ${esc(p.location||'')} • ${esc(p.email||'')} • ${esc(p.phone||'')} • ${esc(p.links||'')}</div>
    <h3>${h.summary}</h3><p>${esc(t.summary)}</p>
    <h3>${h.skills}</h3><p>${t.matched.map(esc).join(' • ')||'—'}</p>
    <h3>${h.exp}</h3><ul>${t.experience.map(e=>`<li>${esc(e)}</li>`).join('')||'<li>Adicione suas experiências na aba 1.</li>'}</ul>
    <h3>${h.edu}</h3><p>${esc(p.education||'—')}</p>`;
  $('#coverLetter').value=buildCoverLetter(t);
  $('#resumePreview').scrollIntoView({behavior:'smooth'});
}
$('#closePreview').addEventListener('click',()=>{ $('#resumePreview').hidden=true; });
$('#printResumeBtn').addEventListener('click',()=>window.print());
$('#copyCoverBtn').addEventListener('click',()=>{ navigator.clipboard.writeText($('#coverLetter').value); alert('Carta copiada.'); });
$('#downloadMdBtn').addEventListener('click',()=>{
  if(!currentTailored) return;
  const t=currentTailored, p=profile;
  const md=t.locale==='en'
    ? `# ${p.name} — ${t.jobTitle}\n\n${t.summary}\n\n## Skills\n${t.matched.join(', ')}\n\n## Experience\n${t.experience.map(e=>'- '+e).join('\n')}\n\n## Cover letter\n${$('#coverLetter').value}\n`
    : `# ${p.name} — ${t.jobTitle}\n\n${t.summary}\n\n## Habilidades\n${t.matched.join(', ')}\n\n## Experiência\n${t.experience.map(e=>'- '+e).join('\n')}\n\n## Carta\n${$('#coverLetter').value}\n`;
  const blob=new Blob([md],{type:'text/markdown'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`curriculo-${t.jobTitle.replace(/[^a-z0-9]+/gi,'-')}.md`; a.click();
});

// Importação de vaga pela extensão do Chrome: #import=<base64url JSON>.
// A extensão lê a vaga na página onde o usuário está logado (LinkedIn, Gupy
// etc.) e manda para cá; quem clica em enviar a candidatura é o usuário.
(function importFromExtension(){
  const m=location.hash.match(/#import=([A-Za-z0-9+/=_-]+)/);
  if(!m) return;
  try{
    const data=JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')))));
    if(!data.title) return;
    const job={id:'ext-'+Date.now(), title:String(data.title).slice(0,200), company:String(data.company||'Empresa não informada').slice(0,120), location:String(data.location||'—').slice(0,120), remote:/remote|remoto/i.test(data.location||''), source:String(data.source||'Extensão').slice(0,60), url:String(data.url||'').slice(0,500), posted:'Hoje', description:String(data.description||'').slice(0,4000)};
    job.country=detectCountry(job.location); job.workType=normalizeWorkType(job); job.jobType=normalizeJobType(job);
    jobs=[job,...jobs]; store.set('empregamatch_jobs',jobs);
    history.replaceState({},'',location.pathname+location.search);
    setTimeout(()=>{ renderJobs(); document.querySelector('[data-tab="vagas"]').click(); alert(typeof t==='function'?t('importDone'):'Vaga importada! Ela está no topo dos resultados.'); },50);
  }catch(e){ /* payload inválido: ignora */ }
})();
// Reescrever resumo com IA (backend /api/tailor; sem chave configurada,
// mostra como ativar e mantém a adaptação por palavras-chave).
document.getElementById('aiRewriteBtn')?.addEventListener('click',async()=>{
  const tr=k=>(typeof t==='function'?t(k):k);
  const status=document.getElementById('aiStatus');
  if(!currentTailored||!profile) return;
  const job=jobs.find(j=>j.id===currentTailored.jobId)||{title:currentTailored.jobTitle,company:currentTailored.company,description:''};
  if(status) status.textContent=tr('aiWorking');
  try{
    const r=await fetch('/api/tailor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile,job})});
    const d=await r.json().catch(()=>({}));
    if(r.status===501){ if(status) status.textContent=tr('aiNotConfigured'); return; }
    if(!r.ok||!d.ok) throw new Error(d.error||r.status);
    currentTailored.summary=d.summary||currentTailored.summary;
    if(d.highlights&&d.highlights.length) currentTailored.experience=[...d.highlights,...currentTailored.experience];
    store.set('empregamatch_tailored',tailored);
    showPreview(currentTailored);
    if(status) status.textContent=tr('aiDone');
  }catch(e){ if(status) status.textContent=tr('aiError'); }
});

// init
fillProfileForm(profile);
renderJobs();
renderTailored();
if(!jobs.length) jobs=SAMPLE_JOBS.slice(), renderJobs();
