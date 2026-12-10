# VagaMatch — PWA: currículo sob medida para cada vaga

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

Para instalar como app: no Chrome/Edge, menu ⋮ → “Instalar VagaMatch” / “Instalar app”.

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
- **Gupy, Glassdoor, Indeed, InfoJobs, Catho — login assistido:** não há API pública para candidatos. Você entra no site oficial (o app abre o site), confirma aqui que está logado, e o app deixa a candidatura pronta. Sem senha no VagaMatch, sem raspagem.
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
