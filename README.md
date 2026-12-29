<p align="center">
	<img src="img/git-blog.png">
</p>

> Um blog pessoal dedicado a tornar a programação acessível para todos, com artigos práticos e didáticos sobre desenvolvimento de software.

<p align="center">
  <a>
    <img src="https://img.shields.io/badge/Atualizado-31%2F12%2F26-cba6f7">
  </a>
</p>

## 📝 Sobre o Projeto

Este blog foi criado com o objetivo de compartilhar conhecimento de forma **simples e acessível**. Todo o conteúdo é desenvolvido pensando em facilitar o aprendizado, utilizando:

- Linguagem clara e objetiva;
- Muitas imagens e exemplos visuais;
- Organização intuitiva;
- Explicações práticas e diretas.

Acesse: https://foj-dev.vercel.app/

## 🎯 Sistema de Dificuldade

Os artigos são organizados por níveis de dificuldade para facilitar sua jornada de aprendizado:

- 🟢 **Básico** - Para quem está começando;
- 🟡 **Intermediário** - Para quem já tem alguma experiência;
- 🔴 **Avançado** - Para quem busca se aprofundar.

## 📚 Conteúdos Abordados

- Rust: variáveis, memória, collections e outros;
- Design e experiência do usuário;
- E muito mais...

## 📅 Frequência de Publicação

Novos artigos são publicados **a cada 15 dias**, garantindo conteúdo de qualidade regularmente.

## 💡 Por que?

Ao longo do meu tempo de faculdade percebi que adorava escrever e que muitos conteúdos infelizmente não são explicados de uma forma simples para que qualquer pessoa possa entender. Depois de começar a escrever um livro de Rust, percebi a necessidade de criar um blog para ir compartilhando pequenos artigos que pudessem complementar o livro e que fossem fáceis o suficiente para ajudar na construção de uma base mais sólida de muitos programadores.

## 🤝 Contribuições

Sugestões de temas e feedback são sempre bem-vindos!

Tem sugestões, dúvidas ou encontrou algum erro? Envie um email para: nilton.f.o.junior@gmail.com

---

## 🛠️ Documentação do projeto

Site estático. Os artigos ficam em Markdown (`posts/`), um script Node (`build.js`) gera as páginas HTML e os PDFs em `dist/`, e o GitHub Actions publica o `dist/` na Vercel a cada push na `main`.

### Estrutura

```
posts/                    artigos em Markdown, inclusive em subpastas (você edita só aqui)
  desenvolvimento/rust/   artigos de desenvolvimento sobre Rust
  design/                 artigos de design
  livros/                 artigos/resenhas de livros
img/                      imagens usadas só em documentação/README
src/                      código-fonte do site
  pages/index.html        página inicial (copiada como está para dist/)
  templates/artigo.html   modelo HTML das páginas de artigo
  css/style.css           estilos da página inicial
  css/artigo.css          estilos dos artigos e da impressão/PDF
  js/script.js            navegação por cenas da página inicial
  js/artigo.js            menu ativo, ícones ao rolar, cópia de código, prévia do PDF e ampliação de imagens
  assets/icons/           ícones da interface (sufixo -icon.svg)
  assets/images/          imagens dos artigos e placeholders
  assets/videos/          vídeos de exemplo
build.js                  gera dist/ a partir de posts/ + src/ (HTML, figuras, código, PDFs)
vercel.json               comandos de build usados pela Vercel
.github/workflows/deploy.yml   build + deploy na Vercel
dist/                     gerado pelo build (não vai para o Git)
```

### Ambiente local

Com Nix:

```bash
nix-shell          # traz Node 22, Chromium e live-server
npm install        # só na primeira vez
npm run build      # gera dist/ (HTML + PDFs)
live-server dist   # pré-visualiza em http://127.0.0.1:8080
```

Sem Nix: tenha Node 20+ e, se quiser PDFs locais, Google Chrome/Chromium no `PATH` (ou aponte `CHROME_PATH=/caminho/do/chrome`).

- `npm run build` → gera HTML e PDFs (`dist/assets/pdfs/*.pdf`).
- `npm run build:no-pdf` → gera só HTML; o botão de baixar usa `window.print()`.
- Se o Chrome não for encontrado, o build avisa e cai no modo sem PDF automaticamente.

### Criar um artigo

Crie um arquivo em `posts/` ou em suas subpastas (ex.: `posts/desenvolvimento/rust/meu-artigo.md`). O build busca os `.md` recursivamente, por exemplo `posts/meu-artigo.md`:

````md
---
titulo: Meu Artigo
tipo: desenvolvimento      # design ou desenvolvimento
data: 2026-12-25
slug: meu-artigo           # opcional; padrão: nome do arquivo
# arquivo: artigo.html     # opcional; força o nome do HTML gerado
# rascunho: true           # opcional; não gera página
---

## Primeira seção

Texto inicial do artigo. Use `##` para seções, `###` para subtítulos
e `####` para subtítulos menores.

### Um subtítulo

Mais texto, com **negrito**, *itálico* e `código`.

<img class="midia midia--natural" src="assets/images/minha-foto.jpg" alt="Descrição da imagem">

*Legenda da imagem*
<small><strong>Fonte:</strong> Próprio Autor</small>

```rust
fn main() {
    println!("Olá!");
}
```

## Segunda seção

O conteúdo é dividido automaticamente entre as duas colunas, equilibrando as seções.

<video class="midia" src="assets/videos/meu-video.mp4" poster="assets/images/capa.jpg" controls preload="metadata"></video>
````

Regras:

- `titulo` é obrigatório; `data` aparece com o tipo (Design/Desenvolvimento) e o tempo estimado de leitura no topo do artigo; `tipo` também define o fundo/seleção e o link de voltar:
  - `desenvolvimento` → `index.html#artigos`
  - `design` → `index.html#artigos-design`
- Cada `##` vira uma `<section>`, mantendo o espaçamento do layout. Todos os títulos (`##`, `###` e `####`) ganham `id` e um link `#` para a âncora; `###` e `####` não entram no menu.
- O build divide o artigo automaticamente em duas colunas, escolhendo o título mais próximo do meio (equilibrando o tamanho das seções). Não é preciso marcar nada no Markdown; se quiser forçar uma divisão específica, coloque `<!-- coluna -->` onde a coluna da direita deve começar.
- Imagens `class="midia"` seguidas de legenda (`*Legenda*` + `<small>Fonte: …</small>`) viram `<figure>/<figcaption>` semânticos, com `width`/`height`, `loading="lazy"` e `decoding="async"`. Clicar na imagem abre a visualização ampliada; clicar de novo, fora ou pressionar Esc fecha.
- Blocos de código com a linguagem informada na abertura (ex.: `rust`, `text`) ganham destaque de sintaxe com highlight.js, rótulo da linguagem e botão **Copiar**.
- O HTML gerado é `artigo-<slug>.html` (ex.: `rust-memoria.md` → `artigo-rust-memoria.html`). Use `arquivo:` no front matter só quando quiser forçar outro nome.
- O PDF gerado tem o mesmo nome-base do HTML (ex.: `dist/assets/pdfs/artigo.pdf`). O botão de baixar abre primeiro uma **pré-visualização do PDF** com o botão **Baixar PDF**; Esc, o botão Fechar ou clicar fora fecham a prévia. No computador usa o visualizador nativo; em telas menores/celular as páginas são renderizadas com PDF.js (arquivos copiados de `pdfjs-dist` para `dist/assets/pdfjs/`).
- No PDF entram todas as imagens do artigo (com as legendas) e os blocos de código destacados. Vídeos locais (`<video class="midia" src="assets/videos/…">`) viram o placeholder `assets/images/placeholder-imagem-video.svg`; vídeos externos (`<video src="https://…">`, `<iframe class="midia" src="https://…">`) viram apenas um link externo clicável. Links normais para vídeos externos, como `[Vídeo no YouTube](https://…)`, também saem clicáveis no PDF.
- O menu de cada artigo lista automaticamente o título do artigo (`#`) e os títulos principais (`## `) do próprio artigo, com links para as âncoras, abaixo dos links Início/Design/Desenvolvimento/Artigos. Ele rola internamente quando há muitos títulos, destaca a seção visível e alterna o rótulo acessível entre “Abrir menu” e “Fechar menu”.
- Listas de capítulos/sumário no Markdown viram links automaticamente: quando um item de lista tem exatamente o mesmo texto de um título do artigo (ignorando maiúsculas, acentos e pontuação), o build o liga à âncora desse título. Se o item precisar apontar para outro trecho, use um link Markdown normal, como `- [Capítulo 1 - Introdução](#introducao)`.
- O artigo tem um link “Pular para o artigo” (visível ao focar pelo teclado).
- Para novas imagens/vídeos, coloque os arquivos em `src/assets/images/` ou `src/assets/videos/` e referencie o caminho dentro do Markdown como `assets/images/...` ou `assets/videos/...` (o build copia `src/assets/` para `dist/assets/`). Ícones de interface ficam em `src/assets/icons/`, com o padrão `<nome>-icon.svg`.

> A página inicial tem uma cena para cada artigo atual (`artigo-rust-memoria.html`, `artigo-rust-collections.html`, `artigo-rust-variables.html`, `artigo-design-centrado-no-usuario-travis-lowdermilk.html` e `artigo-experiencia-do-usuario-ux-cesar-ricardo-stati-camila-freitas-sarmento.html`). Ao criar um artigo novo, adicione a cena correspondente em `src/pages/index.html` e a ordem em `src/js/script.js`.

### Publicar na Vercel via GitHub Actions

O build roda no GitHub Actions (onde o Chrome já existe para gerar os PDFs) e o `dist/` pronto é enviado para a Vercel. A Vercel só hospeda os arquivos estáticos.

#### 1. GitHub

O projeto usa o repositório existente. Para uma cópia nova, os comandos seriam:

```bash
git init
git add .
git commit -m "Site com build por Markdown"
git branch -M main
git remote add origin git@github.com:SEU-USUARIO/SEU-REPO.git
git push -u origin main
```

#### 2. Vercel (uma vez)

```bash
npm install --global vercel
vercel login
vercel link          # na raiz do projeto; cria .vercel/project.json (ignorado pelo Git)
cat .vercel/project.json
```

No GitHub, em **Settings → Secrets and variables → Actions**, crie os secrets:

| Secret | Onde encontrar |
|---|---|
| `VERCEL_TOKEN` | vercel.com/account/tokens |
| `VERCEL_ORG_ID` | campo `orgId` do `.vercel/project.json` |
| `VERCEL_PROJECT_ID` | campo `projectId` do `.vercel/project.json` |

Configuração do projeto na Vercel:

- **Framework Preset:** Other
- **Build Command:** `npm run build`
- **Install Command:** `npm ci`
- **Output Directory:** `dist`
- **Git / Auto deploy:** desligue os deploys automáticos da Vercel (ou não conecte o repositório lá). Quem publica é o GitHub Actions; se os dois rodarem, a Vercel gera um deploy sem PDFs por fora.

Esses comandos também estão em `vercel.json`; se o painel da Vercel estiver com valores diferentes, os campos do painel (quando sobrescritos) é que valem — mantenha os dois iguais.

#### 3. Fluxo do dia a dia

```bash
# escreva/edite posts/meu-artigo.md
npm run build       # opcional: conferir localmente com live-server dist
git add .
git commit -m "Novo artigo: Meu Artigo"
git push
```

O workflow `.github/workflows/deploy.yml` roda:

1. `vercel pull` — baixa as configurações do projeto.
2. `vercel build --prod` — executa `npm ci` e `npm run build` no runner (HTML + PDFs).
3. `vercel deploy --prebuilt --prod` — publica o resultado.

Também dá para disparar manualmente em **Actions → Publicar na Vercel → Run workflow**.

#### Acesso

- **Quem publica:** só quem tem permissão de escrita no repositório GitHub (ative 2FA e proteja a branch `main`).
- **Quem lê:** o site é público, como em qualquer blog estático. O GitHub Pages e a Vercel não têm login de leitor por padrão; a Vercel oferece opções de proteção de deploy em planos/recursos específicos.
- **Rascunhos:** `rascunho: true` impede a geração da página, mas o `.md` continua visível no repositório se ele for público. Para rascunhos realmente privados, mantenha-os fora do repositório público (branch/repo privado ou local).

---

<p align="center">
	Feito com ❤️ para a comunidade dev
</p>
