# Extensão do Chrome — EmpregaMatch

Importa a vaga que você está vendo (LinkedIn, Gupy, Indeed, Catho, InfoJobs,
Glassdoor) para o EmpregaMatch com um clique e ajuda a preencher formulários
de candidatura com o seu perfil. **Quem envia a candidatura é você** — a
extensão nunca clica em enviar sozinha.

## Como instalar (modo desenvolvedor)

1. Baixe o ZIP do EmpregaMatch e descompacte.
2. No Chrome, abra `chrome://extensions`.
3. Ative o **Modo do desenvolvedor** (canto superior direito).
4. Clique em **Carregar sem compactação** e escolha a pasta `extension/`.
5. Abra o EmpregaMatch uma vez, com o perfil salvo — a extensão sincroniza
   seu perfil automaticamente.
6. Abra uma vaga no LinkedIn/Gupy, clique no ícone da extensão e em
   **Importar esta vaga**. Ela abre no EmpregaMatch, pronta para gerar o
   currículo sob medida.
7. Num formulário de candidatura, clique em **Preencher formulário com meu
   perfil**, revise os campos destacados e envie você mesmo.

## Publicar na Chrome Web Store (opcional)

Requer conta de desenvolvedor do Chrome (taxa única de US$ 5) e revisão do
Google. Compacte esta pasta em ZIP e envie pelo painel do desenvolvedor.
Ícones e capturas de tela são pedidos no cadastro.

## Privacidade

O perfil fica guardado só no seu navegador (`chrome.storage.local`) e é usado
para preencher formulários nas páginas que você abrir. Nada é enviado a
servidor pela extensão. A importação manda os dados da vaga para o seu
EmpregaMatch pelo endereço configurado no popup.
