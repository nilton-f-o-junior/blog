<p align="center">
	<img src="img/git-blog.png">
</p>

<p align="center">
  Um blog pessoal dedicado a tornar a programação acessível para todos,<br>
  com artigos práticos e didáticos sobre desenvolvimento de software.
</p>

<p align="center">
  <a href="https://foj-dev.vercel.app/"><strong>🌐 Acessar o blog</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Atualizado-31%2F12%2F26-cba6f7" alt="Atualizado em 31/12/26">
  <img src="https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white" alt="Node.js 20 ou superior">
  <img src="https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white" alt="Deploy na Vercel">
</p>

---

## 🧭 Sumário

- [Sobre o projeto](#-sobre-o-projeto)
- [Conteúdo](#-conteúdo)
- [Tecnologias utilizadas](#-tecnologias-utilizadas)
- [Como executar](#-como-executar)
- [Documentação do projeto](#-documentação-do-projeto)
- [Como contribuir](#-como-contribuir)
- [Agradecimentos](#-agradecimentos)

## 📝 Sobre o projeto

Este blog foi criado para compartilhar conhecimento de forma **simples e acessível**, com:

- Linguagem clara e objetiva;
- Muitas imagens e exemplos visuais;
- Organização intuitiva;
- Explicações práticas e diretas.

## 📚 Conteúdo

- Rust: variáveis, memória, collections e outros;
- Design e experiência do usuário;
- E muito mais...

## 🧰 Tecnologias utilizadas

### Site

| Tecnologia | Uso no projeto |
|---|---|
| HTML5 | Página inicial e modelo das páginas de artigo |
| CSS3 | Layout, estilos dos artigos e da impressão/PDF |
| JavaScript (sem framework) | Navegação, menu, cópia de código, prévia do PDF e ampliação de imagens |
| [Google Fonts (Inter)](https://fonts.google.com/specimen/Inter) | Tipografia |

### Geração do conteúdo

| Tecnologia | Uso no projeto |
|---|---|
| [Node.js](https://nodejs.org/) 20+ | Executa o script de build (`build.js`) |
| [Markdown](https://commonmark.org/) | Formato de escrita dos artigos |
| [gray-matter](https://github.com/jonschlinkert/gray-matter) | Leitura do front matter (título, data, tipo) |
| [Marked](https://marked.js.org/) | Conversão de Markdown para HTML |
| [highlight.js](https://highlightjs.org/) e [marked-highlight](https://github.com/markedjs/marked-highlight) | Destaque de sintaxe nos blocos de código |
| [Chrome/Chromium](https://www.chromium.org/) | Geração dos PDFs durante o build |
| [PDF.js](https://mozilla.github.io/pdf.js/) | Prévia dos PDFs em telas menores |

### Infraestrutura e ambiente

| Tecnologia | Uso no projeto |
|---|---|
| [GitHub Actions](https://docs.github.com/actions) | Build e deploy automáticos a cada push na `main` |
| [Vercel](https://vercel.com/) | Hospedagem do site estático |
| [Nix](https://nixos.org/) | Ambiente de desenvolvimento opcional (`shell.nix`) |
| [live-server](https://github.com/tapio/live-server) | Pré-visualização local |

## 🚀 Como executar

```bash
git clone https://github.com/nilton-f-o-junior/blog.git
cd blog
```

Com Nix:

```bash
nix-shell          # traz Node 22, Chromium e live-server
npm install        # só na primeira vez
npm run build      # gera dist/ (HTML + PDFs)
live-server dist   # pré-visualiza em http://127.0.0.1:8080
```

Sem Nix: tenha Node 20+ e, se quiser PDFs locais, Google Chrome/Chromium no `PATH` (ou aponte `CHROME_PATH=/caminho/do/chrome`). Depois:

```bash
npm install
npm run build
npx live-server dist
```

| Comando | Resultado |
|---|---|
| `npm run build` | Gera HTML e PDFs (`dist/assets/pdfs/*.pdf`) |
| `npm run build:no-pdf` | Gera só o HTML; o botão de baixar usa `window.print()` |

Se o Chrome não for encontrado, o build avisa e cai no modo sem PDF automaticamente.

## 📖 Documentação do projeto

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

## 🤝 Como Contribuir

Sua contribuição é muito importante para este projeto! Você pode ajudar de várias formas:

- ⭐ **Dê uma estrela no repositório** - isso nos motiva a continuar!
- 🔖 **Adicione aos favoritos** - para acompanhar as atualizações;
- 📧 **Entre em contato** - Tem sugestões, dúvidas ou encontrou algum erro? Envie um email para: nilton.f.o.junior@gmail.com
- 🐛 **Reporte problemas** - Abra uma issue descrevendo o que encontrou;
- ✍️ **Sugira melhorias** - Todo feedback é bem-vindo!

## 🌟 Agradecimentos

Obrigado por acompanhar o blog e usar este conteúdo para seus estudos de programação! Se este recurso te ajudou, considere dar uma ⭐ no repositório.

---

<p align="center">
  "A beleza que vive no ato de compartilhar algo com o outro." - Monja Coen
</p>
