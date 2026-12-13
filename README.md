# EmpregaMatch — PWA: currículo sob medida para cada vaga

> **Novo nome (v4, 10/12/2026):** o projeto era **VagaMatch** e passou a se chamar **EmpregaMatch** — nome parecido, verificado em busca na web em 2026-12-10 sem produto com esse nome exato (VagaFit, VagaCerta, VagaIdeal e CarreirasMatch já existem e foram descartados). O repositório no GitHub foi renomeado em 2026-12-10 para `cesarlc/emprega-match` (o endereço antigo redireciona para o novo). Quem já usava o VagaMatch mantém os dados: as chaves `vagamatch_*` do localStorage são migradas para `empregamatch_*` na primeira abertura.

## v4.2 — Testes Playwright em todo o projeto (10/12/2026)
- **Suíte de testes (`tests/`, 28 testes, todos passando):** smoke do topo (inclui regressão do botão quebrado da v4.1), perfil e preenchimento automático, busca e currículo com nota ATS, modo lote (2 vagas → 2 currículos diferentes), acompanhamento e contas, login local, upload de PDF e PWA/acessibilidade. Detalhes em `tests/README.md`.
- **Como rodar:** `npm install` → `npx playwright install chromium` → `npm test` (headless), `npm run test:ui` (interativo), `npm run test:headed` (navegador visível). O Playwright sobe o servidor sozinho (`python3 -m http.server 4173`).
- **CI:** `.github/workflows/test.yml` roda `npm test` a cada push/PR na `main`. Atenção: o GitHub não aceita criar arquivos de workflow pela API — crie esse arquivo pela interface web do GitHub, como foi o `deploy.yml`.
- **Bugs que os testes pegaram e que foram corrigidos nesta versão:**
  - Botão “Instalar app” aparecia mesmo com `hidden`: o `display` do `.btn` vencia o atributo `hidden` — corrigido com `[hidden]{display:none!important}` em `styles.css`.
  - Modal de login ficava aberto por cima do topo depois de criar conta/entrar — agora fecha sozinho (`auth.js`).
  - Leitura de PDF juntava todas as linhas numa só e o autofill não achava nada — agora preserva as quebras de linha (`app.js`, `item.hasEOL`).
  - Topo sem quebra de linha no celular (390px) — `.topbar` agora quebra para duas linhas.
  - **pdf.js agora é local (`lib/pdf.min.js` + `lib/pdf.worker.min.js`)**: antes vinha do CDN e falhava offline — o PWA é offline-first e não pode depender de CDN para ler o currículo. Incluído no cache do service worker.
  - reCAPTCHA: quando o script do Google não carrega (offline), o login mostra o checkbox de fallback em vez de travar — isso também deixa o login testável.

## v5.10.0 — Servidor na raiz para deploy pelo GitHub (13/12/2026)
- O `oauth-server.js` agora mora na **raiz do repo** (com `package.json` apontando `main`/`start` para ele), para o deploy do GitHub na Hostinger subir site + backend juntos. Antes ele ficava só em `server/` e o deploy servia só o site estático (login/agregador em 404). `server/oauth-server.js` virou atalho para os testes.

## v5.9.1 — URL do backend colada errada não quebra o login (13/12/2026)
- Se a URL de callback for colada no campo de backend (aba Contas), o clique montava `/auth/linkedin/callback/auth/linkedin` e dava 404. O front agora limpa esses sufixos (e usa caminho relativo se o backend for a própria origem), o backend limpa o `FRONTEND_URL` e a rota errada redireciona para o login certo.

## v5.9.0 — Nome no topo e contas unificadas (13/12/2026)
- Login com LinkedIn mostra o **nome** no topo (antes podia aparecer "Sair (linkedin)" quando o userinfo falhava; o backend agora também lê nome/e-mail/foto do `id_token` OIDC e o front usa o nome do perfil como reserva).
- **Unificação de contas pelo e-mail**: se já existe conta local com o mesmo e-mail do LinkedIn, é a mesma conta (senha mantida, vínculo marcado, entra dos dois jeitos). Conta criada pelo LinkedIn pode ganhar senha em "Criar conta" com o mesmo e-mail, unificando também.

## v5.8.3 — Backend procura o site subindo as pastas (13/12/2026)
- A v5.8.2 ainda não achou o `index.html` na Hostinger (log: servindo a pasta `nodejs`). Agora o backend sobe a partir da própria pasta procurando `index.html` ou `public_html/index.html` em cada nível, cobrindo public_html do domínio e da conta.

## v5.8.2 — Backend acha o site no public_html da Hostinger (13/12/2026)
- Na Hostinger o app Node roda em `hbuilds/versions/<id>/nodejs`, separado do `public_html` onde o deploy FTP coloca o PWA. O backend procurava `index.html` só na pasta-pai e a página inicial respondia 404 (o agregador e o login já funcionavam). Agora ele procura também em `../../../public_html` e `../../public_html`.

## v5.8.1 — Correção do 503 na Hostinger (13/12/2026)
- A v5.8.0 colocou o `listen()` atrás de `if (require.main === module)`; a hospedagem Node da Hostinger carrega o arquivo como módulo, o `listen()` nunca era chamado e o site inteiro respondeu 503 ("App did not call listen() within 3 seconds"). Removida a guarda: o servidor sempre escuta ao carregar.

## v5.8.0 — Backend agregador, compatibilidade, triagem, extensão e IA (13/12/2026)
- **Backend agregador de vagas** (`GET /api/jobs`): o servidor busca em 7 fontes públicas e gratuitas — Arbeitnow, Remotive, Jobicy, RemoteOK, Himalayas, We Work Remotely (RSS) e repositórios brasileiros de vagas no GitHub (backend-br, frontendbr, react-brasil, soujava, qa-brasil) — normaliza, deduplica e guarda em cache por 30 min. O front usa o backend quando ele está no ar e volta às APIs diretas na hospedagem estática. Todos os filtros continuam valendo no front.
- **Compatibilidade com o perfil**: cada vaga mostra o % das suas habilidades citadas nela, e a ordenação usa título + compatibilidade.
- **Respostas prontas para triagem**: pretensão salarial, inglês, disponibilidade, aviso prévio e mudança/viagens no perfil, com botão "Copiar respostas de triagem" em cada vaga.
- **Extensão do Chrome** (`extension/`): importa a vaga aberta no LinkedIn/Gupy/Indeed/Catho/InfoJobs/Glassdoor para o EmpregaMatch em um clique e preenche formulários de candidatura com o perfil. Quem envia a candidatura é o usuário. Instalação em `extension/README.md`.
- **Currículo reescrito por IA** (`POST /api/tailor`, opcional): só funciona com `AI_API_KEY` no `server/.env` (opcionais `AI_BASE_URL`, `AI_MODEL`); sem chave, o botão explica como ativar e vale a adaptação por palavras-chave. O prompt proíbe inventar experiência.
- Para tudo isso valer em produção, o `server/oauth-server.js` da hospedagem precisa ser esta versão e o app Node reiniciado.

## v5.7.2 — Todos os filtros valem na busca (13/12/2026)
- Título, localização, tipo de trabalho, tipo de vaga, país/internacional e fonte são aplicados juntos, nas vagas das APIs e nos exemplos. A linha de status lista os filtros ativos.
- Tipo de trabalho não é mais decidido pela descrição (vaga presencial de Berlim virava "remota" porque a descrição citava "remote"): vale localização, tipo informado e título.
- Localização sem acento e por termos; país digitado em qualquer idioma compara pelo código; "remoto" casa com vaga remota; vaga remota global vale para qualquer lugar.
- Tipo de vaga também lê o título (freelance, contractor, PJ, estágio, part-time).

## v5.7.1 — Busca filtra pelo título do cargo (13/12/2026)
- **Problema:** buscar "scrum master" trazia Social Media Expert, Werkstudent e outras vagas sem relação — a Arbeitnow ignora o `?search=` e devolve as vagas mais recentes, e não havia filtro local.
- **Correção:** só fica vaga cujo **título** tem a ver com o cargo digitado: frase exata primeiro, depois todas as palavras no título, depois cargo equivalente (Scrum Master ≈ Agile Coach/Master/Lead; Developer ≈ Desenvolvedor). "Agile Test Engineer" não entra como cargo ágil. Campo vazio = navegar sem filtro. Nova fonte **Jobicy** (busca por tag) somada a Arbeitnow e Remotive, em paralelo.
- Descrições limpas (entidades HTML decodificadas, sem `&lt;div&gt;` na tela) e data corrigida (Arbeitnow manda segundos Unix; antes aparecia 21/01/1970).
- **Realidade das fontes gratuitas:** para cargos de agilidade o volume é pequeno (em 13/12/2026, zero vagas de Scrum Master nas três fontes). Relevância garantida, volume não — para volume, LinkedIn/Indeed/Gupy pelos botões oficiais e colagem manual.

## v5.7.0 — Login com LinkedIn preenche o perfil (13/12/2026)
- Ao entrar com o LinkedIn, o sistema puxa **nome, e-mail, foto e idioma** (userinfo OpenID Connect) e preenche o perfil automaticamente — criando o perfil se ainda não existir. Nome/e-mail já digitados pelo usuário **não** são sobrescritos; a foto é sempre atualizada e aparece no topo e no cartão do perfil. O idioma do LinkedIn vira o idioma da interface se o usuário nunca escolheu um.
- **Limite do LinkedIn:** apps comuns só recebem nome/e-mail/foto/idioma. Título, experiências e habilidades não são liberados pela API — para isso continua valendo importar o PDF exportado do LinkedIn na aba Perfil.
- Service worker: o fallback para `index.html` agora vale só para navegação; imagem externa que falha (ex.: foto do LinkedIn) não recebe HTML no lugar.
- Para os dados chegarem em produção, o `server/oauth-server.js` da hospedagem precisa ser esta versão (o backend antigo só devolvia a flag de login, sem nome/e-mail/foto).

## v5.6.1 — URLs versionadas contra o cache do CDN (13/12/2026)
- **O CDN serviu arquivo antigo depois do deploy:** a v5.6 subiu e o `index.html` novo chegou (botão do LinkedIn visível), mas o CDN da Hostinger (hcdn, `max-age` de 7 dias) continuou servindo o `auth.js` antigo — o botão aparecia e o clique não fazia nada. Confirmado comparando o arquivo no ar (6.017 bytes, versão antiga) com a origem (12.113 bytes, versão nova).
- **Correção:** CSS e JS locais agora são referenciados com `?v=<versão>` no `index.html`, no `ASSETS` do service worker e no `workerSrc` do pdf.js. Cada deploy usa URLs novas, então CDN e navegador buscam os arquivos novos na hora. Teste de regressão em `tests/08-pwa-a11y.spec.js` confere o versionamento e a sincronia com o service worker. Ao subir uma versão nova, atualize o `?v=` nos três lugares.

## v5.6 — Login com LinkedIn no modal (13/12/2026)
- **Botão “Continuar com LinkedIn” no topo do modal de login**, com o logo em SVG embutido (não depende da fonte de ícones) e divisor “ou” antes do e-mail/senha. Traduzido nos 12 idiomas.
- **Fluxo real (OAuth oficial):** o clique vai para o backend (`GET /auth/linkedin` em `server/oauth-server.js`), que redireciona para o LinkedIn; o callback troca o código por token com o `client_secret` guardado só no servidor, busca nome e e-mail no userinfo (escopos `openid profile email`) e devolve o usuário ao app já logado — o topo mostra o nome, a conta fica marcada como conectada e nome/e-mail preenchem o perfil se estiverem vazios (nunca sobrescrevem o que já foi preenchido). A senha do LinkedIn é digitada só no site oficial do LinkedIn.
- **Sem backend, sem fingimento:** na hospedagem estática (sem backend configurado), clicar no botão mostra a orientação para configurar na aba Contas conectadas, em vez de cair num 404 ou fingir login. Para funcionar em produção: app criado no LinkedIn Developers com a URL de redirecionamento `https://SEU-BACKEND/auth/linkedin/callback`, `LINKEDIN_CLIENT_ID`/`LINKEDIN_CLIENT_SECRET` no `server/.env` (nunca no front nem no GitHub) e o backend Node rodando (VPS/hospedagem Node), com a URL dele salva na aba Contas conectadas.
- **Teste novo** em `tests/06-auth.spec.js`: botão visível com SVG, orientação sem backend sem sair da página, e retorno `?linkedin=connected` criando a sessão.

## v5.5 — Auditoria da madrugada: layout mobile, backend e testes (11/12/2026)
Auditoria completa enquanto o Cesar dormia: suíte Playwright, layout em 390px e 1280px, backend e fluxos (busca, currículo, lote, login, i18n). APIs Arbeitnow, Remotive e ipwho.is respondendo.
- **Layout mobile (390px) — botões estouravam a tela:** o `.btn` tinha `white-space:nowrap` e altura fixa, então rótulos longos saíam do cartão — “Preencher automaticamente com o texto colado” (perfil) e os botões do lote (vagas). Em telas até 800px o texto do botão agora pode quebrar em duas linhas, mantendo 40px de altura mínima.
- **Layout mobile — URLs longas alargavam os cartões:** o link de callback do LinkedIn em `<code>` (contas) e links longos na descrição da vaga empurravam o cartão para fora da tela. Agora `code` e `.job` usam `overflow-wrap:anywhere` e os itens do grid têm `min-width:0`.
- **Backend — callback do LinkedIn podia derrubar o servidor:** `GET /auth/linkedin/callback` fazia `fetch` ao LinkedIn sem try/catch; no Express 4, uma falha de rede vira rejeição não tratada e mata o processo. Agora responde 502 com elegância e o servidor continua vivo. Novo smoke test do backend: `npm run test:backend` (`tests/backend-smoke.cjs`) — testa GET /, /health, /api/verify-captcha e os endpoints do LinkedIn com a rede simulada fora.
- **Teste de acessibilidade quebrado pela v5.4:** o botão de fechar o modal agora tem só um SVG (sem texto), e o teste “todo botão tem texto visível” contava `innerText` vazio. O teste agora aceita `aria-label`/`title` como nome do botão — o botão estava certo, o teste estava rígido demais.
- **Fluxos confirmados no navegador local:** busca com APIs fora do ar cai para os exemplos offline sem erro; currículo sob medida com nota ATS; lote gera 1 currículo por vaga (2 vagas → 2 currículos, jobIds distintos); login local com checkbox de fallback do reCAPTCHA; troca de idioma pt→en→pt.

## v5.4 — X de fechar em SVG (10/12/2026)
- **X à prova de fonte:** a v5.3 deixou o ícone escuro, mas ele ainda dependia da fonte Material Symbols (Google Fonts). Se a fonte não carrega, o X some. Agora o botão de fechar o modal usa um **SVG embutido** — renderiza sempre, com ou sem a fonte.
- **Cache teimoso:** o aviso de “chave de teste” no reCAPTCHA e o botão vazio que persistiam no navegador de teste eram arquivos antigos em cache: o service worker antigo continua servindo os arquivos dele mesmo depois de Ctrl+Shift+R. O servidor já tinha a chave real e o CSS novo (confirmado lendo os arquivos no ar). Para ver a versão nova na hora: abra o site numa **aba anônima** (sem service worker e sem cache), ou limpe os dados do site e recarregue. A v5.3 já tinha `clients.claim()`, então a próxima visita normal também pega a versão nova.

## v5.3 — Botão de fechar invisível, de verdade (10/12/2026)
- **Causa raiz:** o `✕` da v5.2 foi trocado pelo ícone Material `close`, mas o botão é `.btn.ghost`, que tem texto **branco** (certo no topo escuro) — e o cartão do modal é branco. O ícone estava lá, branco sobre branco, invisível. O mesmo valia para o “Fechar” da prévia do currículo. Agora, botões fantasma dentro de cartões (`.card` e `.modal-card`) usam a tinta escura.
- **Atualização travada no navegador:** o aviso de “chave de teste” no reCAPTCHA vinha de um `auth.js` antigo em cache — o servidor já tinha a chave real. O service worker agora usa `clients.claim()` para a versão nova assumir as abas abertas na hora. Quem ainda vir a versão antiga, atualiza com **Ctrl+Shift+R** (ou fecha a aba e abre de novo).

## v5.2 — Modal de login limpo (10/12/2026)
- **Mensagens removidas do modal:** saíram o parágrafo “Login local (neste aparelho). Senha com hash SHA-256…” e o texto de status do reCAPTCHA — eram informações de desenvolvedor, não do usuário. O aviso de chave de teste agora vai só para o console do navegador (`console.warn`). O feedback de ação (“Conta criada”, “Login feito”) continua.
- **Ícone de fechar arrumado:** o botão usava o caractere `✕`, que virava um quadrado vazio em alguns navegadores. Agora usa o ícone Material `close`, igual ao resto do app, com `aria-label="Fechar"`.

## v5.1 — reCAPTCHA v2 de verdade (10/12/2026)
- **Chave em um só lugar:** a Site Key fica só em `auth.js`, na constante `RECAPTCHA_SITE_KEY`. O `index.html` não tem mais `data-sitekey` nem `class="g-recaptcha"` — antes, o Google renderizava o widget sozinho e o `auth.js` tentava renderizar de novo no mesmo lugar, o que derrubava o widget para o checkbox offline.
- **Espera o script do Google:** ao abrir o login, o código agora aguarda até 2s o `grecaptcha` carregar (o script é `async`) antes de cair no checkbox offline.
- **Validação no servidor:** o backend (`server/oauth-server.js`) ganhou `POST /api/verify-captcha`, que confere o token no Google usando `RECAPTCHA_SECRET` (de `server/.env`, nunca no front-end nem no GitHub). Sem backend, a validação fica só no navegador e o login segue normalmente.
- **Aviso de chave de teste:** enquanto a chave de teste estiver configurada, o modal mostra o aviso; com chave real, ele some.

## reCAPTCHA v2 — chave real (sem passar a chave para ninguém)
1. Abra https://www.google.com/recaptcha/admin e crie as chaves: tipo **v2 — "Não sou um robô"** (Checkbox), domínio `emprega-match.nextstageflow.tech` (adicione `localhost` também para testar local).
2. **Site Key** → cole em `auth.js`, na linha `const RECAPTCHA_SITE_KEY = '...'`, no lugar da chave de teste. É o único lugar do front-end — não coloque a chave no `index.html`.
3. **Secret Key** → cole em `server/.env`, na linha `RECAPTCHA_SECRET=...`. Nunca coloque a Secret no front-end, no `index.html` nem no GitHub.
4. Suba a mudança: `git push` na `main` dispara o deploy para a Hostinger e o widget real passa a aparecer no login.
5. **Limite da hospedagem atual:** o site no ar é estático (Hostinger compartilhada) e o `server/` não é enviado no deploy — por isso a validação do token no servidor só acontece onde o `server/oauth-server.js` estiver rodando (VPS ou hospedagem Node). Sem ele, o widget real funciona no navegador, mas o token não é conferido no servidor.
6. ✅ **Site Key real já configurada** (2026-12-10, commit `cf837b2` do Cesar). Falta só a Secret em `server/.env`, no servidor Node, para a validação no servidor funcionar.

## v5 — Internacionalização, filtros e vagas internacionais (10/12/2026)
- **Internacionalização (`i18n.js`, 12 idiomas):** português, inglês, espanhol, francês, alemão, italiano, holandês, polonês, russo, japonês, chinês e árabe. O idioma é detectado automaticamente pelo **país do IP** de quem acessa (ipwho.is, sem chave; sem IP ou sem país mapeado, usa o idioma do navegador) e pode ser trocado no seletor do topo — a escolha fica salva no navegador. Sem tradução para uma chave, cai para inglês e depois português.
- **Filtros de busca:** tipo de vaga (tempo integral, meio período, contrato, estágio, freelancer), tipo de trabalho (**remoto, híbrido ou presencial**) e localização, além da fonte.
- **Vagas internacionais:** checkbox “Buscar vagas internacionais (todos os países do mundo)” — sem ele, só aparecem vagas do Brasil; com ele, o mundo todo, com filtro opcional por país (lista de países). As vagas mostram selos de país, tipo de trabalho e tipo de vaga. Vaga colada manualmente também tem campo de país.
- **Currículo e carta em inglês:** quando a vaga é de outro país (não Brasil), o resumo adaptado, os títulos da prévia e a **carta de apresentação saem em inglês** (`buildTailoredForJob` detecta o país da vaga por `detectCountry`). Vaga brasileira continua em português. O conteúdo do seu perfil (experiências, formação) é usado como você escreveu; os textos gerados saem no idioma da vaga.
- **Autofill melhorado para currículos reais:** testado com o CV real do Cesar — agora entende nome TODO EM MAIÚSCULAS, título em 2 linhas e o formato “Cargo | Empresa” + linha de período + bullets, virando “Cargo | Empresa | Período | conquista”; e filtra o lixo da seção de competências (títulos de coluna, ícones).
- **Testes:** suíte subiu para 40 testes, todos passando (`tests/09-i18n-international.spec.js`).

## v4.1 — Correção do topo (10/12/2026)
- O botão “Entrar / Criar conta” mostrava o código `<span class="material-symbols-rounded">lock</span>` como texto, porque `updateAuthUI()` em `auth.js` usava `textContent` com HTML — corrigido para `innerHTML`.

## v4 — Preenchimento automático, ícones Material e botões padronizados (10/12/2026)
- **Preenchimento automático (`autofill.js`):** envie o PDF do currículo ou o PDF exportado do LinkedIn (LinkedIn → perfil → Mais → Salvar como PDF), ou cole o texto do perfil e clique em “Preencher automaticamente”. O parser extrai nome, título, e-mail, telefone, localização, resumo, experiências, habilidades, formação e links, preenche o formulário e já salva — você só revisa o que faltar. Nada é inventado: só o que está no documento.
  - Por que não ler o LinkedIn direto pela URL? O LinkedIn bloqueia leitura do perfil público pelo navegador (exige login e bloqueia raspagem) e não há API pública para isso — por isso o caminho automático é o PDF exportado ou o texto colado.
- **Ícones Material:** todos os ícones da interface usam Material Symbols Rounded (o mesmo conjunto de ícones do Material UI), via Google Fonts — nada de emojis como ícone. O Material UI em si é uma biblioteca React, e o app é um PWA em HTML/JS puro; reescrevê-lo em React só pelos ícones não valia a pena, então usamos os ícones oficiais do Material.
- **Botões padronizados:** todos os botões têm a mesma altura (40px, 44px no principal), com ícone + texto alinhados — inclusive Entrar / Criar conta, Backup e Restaurar no topo.
- **Logo nova:** `icons/icon.svg` e `icons/logo-empregamatch-512.png` — maleta com check em verde-azulado, com o nome EmpregaMatch.

## v3 — Modo lote assistido (10/12/2026)

Feito para o Cesar, desenvolvedor de software empreendedor.
Interface em pt-BR. Funciona 100% no navegador, sem servidor e sem custo.

## O que ele faz
1. **Perfil / currículo** — envie um PDF (extraído com pdf.js, no seu navegador), cole o texto do LinkedIn ou preencha o formulário.
   - LinkedIn: não dá para importar por link — o LinkedIn bloqueia. Exporte: Perfil → Mais → Salvar como PDF, e envie o PDF aqui.
2. **Buscar vagas** — digite a vaga desejada e busque nas APIs públicas gratuitas, sem chave:
   - Arbeitnow — https://www.arbeitnow.com/api/job-board-api
   - Remotive — https://remotive.com/api/remote-jobs
   - Exemplos brasileiros inclusos para testar offline.
   - Para LinkedIn, Indeed, Gupy, Catho e InfoJobs: o app abre o site oficial em 1 clique e permite **colar qualquer vaga manualmente** — é o caminho oficial, que não quebra e não exige sua senha.
3. **Currículo sob medida** — para cada vaga, o app:
   - extrai as palavras-chave da descrição,
   - cruza com seu perfil e calcula a **nota ATS (0–100%)**,
   - reordena suas experiências por relevância,
   - reescreve o resumo para aquela vaga,
   - gera uma **carta de apresentação**,
   - lista as palavras que faltam (só adicione se for verdade),
   - exporta em PDF (via impressão) e em Markdown.

## v3 — Modo lote assistido (10/12/2026)
Na aba **Buscar vagas**, marque **“Selecionar para o lote”** nas vagas que quiser e use o painel **“Modo lote assistido — 1 currículo por vaga”**:
- **Gerar currículos do lote:** gera **1 currículo sob medida por vaga selecionada** — cada vaga passa individualmente pelo motor ATS (palavras-chave daquela vaga + seu perfil), com nota ATS própria, resumo reescrito só para ela, experiências reordenadas só para ela e carta própria. **Não é um currículo genérico para todas.**
- **Candidatar-se em lote (assistido):** anda **1 vaga por vez** — garante o currículo próprio daquela vaga, copia o texto dela, abre a vaga original e marca como “Candidatado”. Você confirma o envio no site e clica OK para ir para a próxima. Parar no meio mantém as já prontas como “Candidatado”.
- O envio final continua sendo confirmado por você no site oficial: candidatura 100% automática, sem confirmação, violaria os termos dos sites e poderia bloquear sua conta — por isso o lote é assistido e sequencial (abrir muitas abas de uma vez também seria bloqueado pelo navegador).

Arquivos novos/alterados na v3: `batch.js` (lógica do lote), `app.js` (`buildTailoredForJob()` — 1 currículo por vaga — e `tailoredCopyText()`), `tracking.js` (candidatura assistida agora copia o texto completo daquela vaga), `index.html` (painel do lote), `styles.css`.

## Como rodar
Opção 1 — só abrir (recursos de PWA precisam de servidor):
```bash
cd vaga-match-pwa
python3 -m http.server 8000
# abra http://localhost:8000
```
Opção 2 — duplo clique em `index.html` (funciona, mas sem service worker offline).

Para instalar como app: no Chrome/Edge, menu ⋮ → “Instalar EmpregaMatch” / “Instalar app”.

## Arquivos
- `index.html` — interface
- `styles.css` — visual
- `app.js` — busca, PDF, motor ATS e exportação
- `manifest.json` + `sw.js` + `icons/icon.svg` — PWA instalável e offline
- `exemplo-curriculo.txt` — texto de exemplo para colar
- `exemplo-vaga.txt` — descrição de vaga de exemplo para colar

## Limites honestos
- Não existe busca em “todos os sites” sem login/API oficial. Sites grandes bloqueiam raspagem.
- A nota ATS é uma estimativa por palavras-chave, não garantia de entrevista.
- Revise sempre o currículo gerado antes de enviar. Nunca invente experiência.

## Privacidade
Seus dados ficam em `localStorage` no seu navegador. Use Backup/Restaurar no topo para levar seus dados para outro aparelho.

## v2 — Contas, login, reCAPTCHA, privacidade e acompanhamento (10/12/2026)

### Central — tudo em um só lugar
Aba **Central** (🏠): perfil, contas conectadas, vagas encontradas, currículos gerados e candidaturas, com próximo passo sugerido. Aba **Acompanhamento**: funil Novo → Currículo gerado → Candidatado → Entrevista → Oferta / Rejeitado, com anotações e filtro por status.

### Contas conectadas (aba 2)
- **LinkedIn — OAuth real:** Sign In with LinkedIn (openid, profile, email). Configure `server/oauth-server.js` com `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET` e Redirect URI. Sem backend, o app marca "modo demonstração" e avisa na tela.
- **Gupy, Glassdoor, Indeed, InfoJobs, Catho — login assistido:** não há API pública para candidatos. Você entra no site oficial (o app abre o site), confirma aqui que está logado, e o app deixa a candidatura pronta. Sem senha no EmpregaMatch, sem raspagem.
- **Candidatura assistida:** botão “Candidatar-se (assistido)” exige reCAPTCHA validado, copia o currículo sob medida, abre a vaga original e marca como Candidatado. Você confirma no site — candidatura 100% automática violaria os termos e poderia bloquear sua conta.

### Login + reCAPTCHA v2
- Login local: e-mail + senha com hash SHA-256, só no navegador. Botão 🔐 no topo.
- reCAPTCHA v2 no login/cadastro e antes de candidatar-se. Chave de TESTE do Google em `auth.js` (`6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI`) — troque pela sua Site Key em produção e valide o token no backend.

### Privacidade, Termos, Cookies e dados retidos (LGPD)
- `privacidade.html` — o que é retido, onde fica, por quanto tempo e como apagar.
- `termos.html` — uso aceitável, limites das APIs e responsabilidade.
- Banner de cookies no rodapé do app: só armazenamento local essencial, opção "Só essenciais".
- Apagar tudo: Central → Apagar todos os meus dados (limpa o localStorage).

### Backend OAuth (opcional)
```
cd server
npm install express
LINKEDIN_CLIENT_ID=... LINKEDIN_CLIENT_SECRET=... node oauth-server.js
# http://localhost:3001/health
```
