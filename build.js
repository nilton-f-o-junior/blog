#!/usr/bin/env node
/**
 * build.js — gera o site em dist/ a partir dos posts em Markdown (busca recursiva em posts/)
 *
 * Uso:
 *   node build.js            → HTML + PDFs (precisa de Chrome/Chromium)
 *   node build.js --no-pdf   → só HTML (e o botão de baixar usa window.print())
 *   CHROME_PATH=/caminho/do/chrome node build.js
 *
 * Fontes em src/: pages/ (HTML), css/, js/, assets/ e templates/.
 *
 * Para cada post:
 *   - front matter: titulo (obrigatório), tipo (design | desenvolvimento),
 *     data, slug, arquivo, rascunho
 *   - o Markdown é dividido automaticamente em duas colunas equilibradas;
 *     o marcador <!-- coluna --> é opcional e força um ponto de quebra manual
 *   - cada "## " vira uma <section>; "###" e "####" viram h3 e h4
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import matter from 'gray-matter';
import { marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import hljs from 'highlight.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const POSTS = path.join(ROOT, 'posts');
const TEMPLATE = fs.readFileSync(path.join(SRC, 'templates', 'artigo.html'), 'utf8');

const MARCADOR_COLUNA = /<!--\s*coluna\s*-->/i;

const TIPOS = {
  design: { bodyAttrs: ' data-tipo="design"', voltar: 'index.html#artigos-design', rotulo: 'Design' },
  desenvolvimento: { bodyAttrs: '', voltar: 'index.html#artigos', rotulo: 'Desenvolvimento' },
};

// Syntax highlighting nos blocos de código durante o build.
marked.use(
  markedHighlight({
    emptyLangClass: 'hljs',
    langPrefix: 'hljs language-',
    highlight(codigo, linguagem) {
      const lang = hljs.getLanguage(linguagem) ? linguagem : 'plaintext';
      return hljs.highlight(codigo, { language: lang, ignoreIllegals: true }).value;
    },
  })
);

const querPdf = !process.argv.includes('--no-pdf') && process.env.NO_PDF !== '1';
const chrome = querPdf ? acharChrome() : null;
const gerarPdf = querPdf && Boolean(chrome);

if (querPdf && !chrome) {
  console.warn('Aviso: Chrome/Chromium não encontrado. Os PDFs não serão gerados e o botão de baixar vai usar window.print().');
}

// ---------------------------------------------------------------------------
// Funções auxiliares
// ---------------------------------------------------------------------------

function escapeHtml(valor) {
  return String(valor).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function slugify(texto) {
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function textoPlano(html) {
  const entidades = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return String(html)
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (original, entidade) => {
      if (entidade[0] === '#') {
        const codigo =
          entidade[1].toLowerCase() === 'x'
            ? parseInt(entidade.slice(2), 16)
            : parseInt(entidade.slice(1), 10);
        return Number.isFinite(codigo) ? String.fromCodePoint(codigo) : original;
      }
      return entidades[entidade.toLowerCase()] ?? original;
    })
    .trim();
}

function linkAncora(id, texto) {
  return `<a class="ancora" href="#${id}" aria-label="Link para a seção ${escapeHtml(texto)}"><span aria-hidden="true">#</span></a>`;
}

/** Dimensões originais da imagem (para width/height no <img> e evitar salto de layout). */
function dimensoesImagem(src) {
  if (!src || /^(https?:)?\/\//.test(src) || src.startsWith('data:')) return null;
  const arquivo = path.join(SRC, src.replace(/^\.?\//, '').split(/[?#]/)[0]);
  let buf;
  try {
    buf = fs.readFileSync(arquivo);
  } catch {
    return null;
  }

  if (buf.length >= 24 && buf.toString('ascii', 1, 4) === 'PNG') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 10 && buf.toString('ascii', 0, 3) === 'GIF') {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marcador = buf[i + 1];
      if (marcador === 0xd8 || marcador === 0xd9) {
        i += 2;
        continue;
      }
      const tamanho = buf.readUInt16BE(i + 2);
      if (marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador)) {
        return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
      }
      i += 2 + tamanho;
    }
  }
  if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const tipo = buf.toString('ascii', 12, 16);
    if (tipo === 'VP8X') {
      return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    }
    if (tipo === 'VP8L') {
      const bits = buf.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (tipo === 'VP8 ') {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
  }
  if (/\.svg$/i.test(arquivo)) {
    const svg = buf.toString('utf8', 0, Math.min(buf.length, 4096));
    const viewBox = svg.match(/viewBox=["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)/i);
    if (viewBox) return { width: Math.round(Number(viewBox[1])), height: Math.round(Number(viewBox[2])) };
  }
  return null;
}

function prepararImagem(tag) {
  const src = (tag.match(/\bsrc="([^"]+)"/i) || [])[1];
  let novo = tag;
  if (!/\bloading\s*=/i.test(novo)) novo = novo.replace(/<img\b/i, '<img loading="lazy"');
  if (!/\bdecoding\s*=/i.test(novo)) novo = novo.replace(/<img\b/i, '<img decoding="async"');
  const dims = src ? dimensoesImagem(src) : null;
  if (dims && dims.width && dims.height) {
    if (!/\bwidth\s*=/i.test(novo)) novo = novo.replace(/<img\b/i, `<img width="${dims.width}"`);
    if (!/\bheight\s*=/i.test(novo)) novo = novo.replace(/<img\b/i, `<img height="${dims.height}"`);
  }
  return novo;
}

function montarFigura(midia, legenda, classe = 'figura', extra = '') {
  const partes = [midia];
  if (extra) partes.push(extra);
  if (legenda) partes.push(`<figcaption>${legenda.trim()}</figcaption>`);
  return `<figure class="${classe}">\n${partes.join('\n')}\n</figure>`;
}

/** <img class="midia"> + legenda (<p><em>…</em><small>…</small></p>) → <figure>/<figcaption>. */
function transformarMidias(html) {
  return html.replace(
    /(<img\b[^>]*\bclass="[^"]*\bmidia\b[^"]*"[^>]*>)(?:\s*<p>((?:(?!<\/p>)[\s\S])*?<small>[\s\S]*?)<\/p>)?/g,
    (original, img, legenda) => montarFigura(prepararImagem(img), legenda)
  );
}

function ehEnderecoExterno(src) {
  return /^(?:https?:)?\/\//i.test(src || '');
}

function atributoHtml(tag, nome) {
  const encontrado = tag.match(new RegExp(`\\b${nome}="([^"]*)"`, 'i'));
  return encontrado ? encontrado[1] : '';
}

function srcDeVideo(tag) {
  const direto = atributoHtml(tag, 'src');
  if (direto) return direto;
  const fonte = tag.match(/<source\b[^>]*\bsrc="([^"]+)"/i);
  return fonte ? fonte[1] : '';
}

/** Link externo de vídeo: converte páginas de incorporação conhecidas no link normal. */
function linkVideoExterno(url) {
  let destino = url;
  try {
    const endereco = new URL(url, 'https://exemplo.invalido');
    const host = endereco.hostname.replace(/^www\./, '');
    const incorporadoYoutube =
      (host === 'youtube.com' || host === 'youtube-nocookie.com') &&
      endereco.pathname.startsWith('/embed/') &&
      endereco.pathname.split('/')[2];
    const incorporadoVimeo =
      host === 'player.vimeo.com' && /^\/video\/(\d+)/.test(endereco.pathname);
    if (incorporadoYoutube) {
      destino = `https://www.youtube.com/watch?v=${incorporadoYoutube}`;
    } else if (incorporadoVimeo) {
      destino = `https://vimeo.com/${endereco.pathname.match(/^\/video\/(\d+)/)[1]}`;
    }
  } catch {
    // mantém o endereço original
  }
  const href = escapeHtml(destino);
  return `<a href="${href}" target="_blank" rel="noopener noreferrer">${escapeHtml(destino)}</a>`;
}

/** Vídeos: na tela mostra o player; no PDF, vídeo local vira o placeholder de vídeo
 *  e vídeo externo vira apenas um link clicável. */
function transformarVideos(html) {
  const VIDEO = '<video\\b[^>]*\\bclass="[^"]*\\bmidia\\b[^"]*"[^>]*>[\\s\\S]*?<\\/video>';
  const LEGENDA = '(?:(?!<\\/p>)[\\s\\S])*?<small>[\\s\\S]*?';
  const figuras = [];
  const guardar = (figura) => `\u0000FIGURA_VIDEO_${figuras.push(figura) - 1}\u0000`;

  const montarVideo = (video, legenda) => {
    const src = srcDeVideo(video);
    const descricao =
      atributoHtml(video, 'aria-label') || atributoHtml(video, 'title') || 'Vídeo do artigo';
    const impressao = ehEnderecoExterno(src)
      ? `<div class="video-impressao video-impressao--link">${linkVideoExterno(src)}</div>`
      : `<div class="video-impressao"><img class="midia" src="assets/images/placeholder-imagem-video.svg" width="1920" height="1080" alt="${escapeHtml(descricao)}"></div>`;
    return guardar(montarFigura(video, legenda, 'figura figura-video', impressao));
  };

  // O marked envolve <video> em <p> (não é uma tag de bloco HTML para ele).
  // Trata legenda no mesmo parágrafo, em parágrafo seguinte e sem legenda.
  let resultado = html.replace(
    new RegExp(`<p>\\s*(${VIDEO})\\s*(${LEGENDA})\\s*<\\/p>`, 'g'),
    (original, video, legenda) => montarVideo(video, legenda)
  );
  resultado = resultado.replace(
    new RegExp(`<p>\\s*(${VIDEO})\\s*<\\/p>(?:\\s*<p>(${LEGENDA})<\\/p>)?`, 'g'),
    (original, video, legenda) => montarVideo(video, legenda)
  );
  resultado = resultado.replace(
    new RegExp(`(${VIDEO})(?:\\s*<p>(${LEGENDA})<\\/p>)?`, 'g'),
    (original, video, legenda) => montarVideo(video, legenda)
  );

  resultado = resultado.replace(
    /(<iframe\b[^>]*\bclass="[^"]*\bmidia\b[^"]*"[^>]*>(?:[\s\S]*?<\/iframe>)?)(?:\s*<p>((?:(?!<\/p>)[\s\S])*?<small>[\s\S]*?)<\/p>)?/g,
    (original, iframe, legenda) => {
      const src = atributoHtml(iframe, 'src');
      const impressao = `<div class="video-impressao video-impressao--link">${linkVideoExterno(src)}</div>`;
      return guardar(montarFigura(iframe, legenda, 'figura figura-video', impressao));
    }
  );

  return resultado.replace(/\u0000FIGURA_VIDEO_(\d+)\u0000/g, (original, indice) => figuras[Number(indice)]);
}

const ROTULOS_LINGUAGEM = {
  rust: 'Rust',
  text: 'Texto',
  txt: 'Texto',
  plaintext: 'Texto',
  js: 'JavaScript',
  javascript: 'JavaScript',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  html: 'HTML',
  xml: 'XML',
  css: 'CSS',
  json: 'JSON',
  bash: 'Bash',
  sh: 'Shell',
  shell: 'Shell',
  md: 'Markdown',
  markdown: 'Markdown',
  sql: 'SQL',
  py: 'Python',
  python: 'Python',
  toml: 'TOML',
  yaml: 'YAML',
  yml: 'YAML',
  diff: 'Diff',
  c: 'C',
  cpp: 'C++',
  java: 'Java',
  go: 'Go',
};

function rotuloLinguagem(linguagem) {
  if (!linguagem) return 'Código';
  const chave = linguagem.toLowerCase();
  return ROTULOS_LINGUAGEM[chave] || chave.charAt(0).toUpperCase() + chave.slice(1);
}

/** Bloco de código com rótulo da linguagem e botão de copiar. */
function transformarCodigo(html) {
  return html.replace(
    /<pre><code class="hljs(?: language-([^"]+))?">([\s\S]*?)<\/code><\/pre>/g,
    (original, linguagem, codigo) => {
      const lang = linguagem || '';
      const classe = lang ? `hljs language-${lang}` : 'hljs';
      const rotulo = rotuloLinguagem(lang);
      return `<div class="bloco-codigo">
<div class="codigo-topo">
<span class="codigo-linguagem">${escapeHtml(rotulo)}</span>
<button type="button" class="copiar-codigo" aria-label="Copiar bloco de código">Copiar</button>
</div>
<pre><code class="${classe}">${codigo}</code></pre>
</div>`;
    }
  );
}

/** Dá id e link "#" aos subtítulos h3/h4; os h2 já recebem id e âncora no renderColuna. */
function adicionarAncorasSubtitulos(html, ids) {
  return html.replace(/<(h[34])>([\s\S]*?)<\/\1>/g, (original, tag, conteudo) => {
    const texto = textoPlano(conteudo);
    const base = slugify(texto) || 'secao';
    let id = base;
    let n = 2;
    while (ids.has(id)) id = `${base}-${n++}`;
    ids.add(id);
    return `<${tag} id="${id}">${conteudo}${linkAncora(id, texto)}</${tag}>`;
  });
}

function finalizarHtml(html, ids) {
  let resultado = transformarCodigo(html);
  resultado = adicionarAncorasSubtitulos(resultado, ids);
  resultado = transformarMidias(resultado);
  resultado = transformarVideos(resultado);
  return resultado;
}

/** Normaliza texto para comparar títulos e itens de lista (sem acentos, caixa ou pontuação). */
function normalizarTexto(texto) {
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Transforma itens de lista sem link cujo texto é igual ao de um título do artigo
 *  em links para a âncora desse título (útil para listas de capítulos/sumários).
 *  O prefixo "Capítulo N - " é ignorado na comparação. */
function vincularItensDeLista(htmls) {
  const chave = (texto) => normalizarTexto(texto).replace(/^capitulo\s+\d+\s+/, '');
  const mapa = new Map();
  for (const html of htmls) {
    for (const m of html.matchAll(/<h[234]\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/h[234]>/g)) {
      const texto = chave(textoPlano(m[2]).replace(/#+\s*$/, ''));
      if (texto && !mapa.has(texto)) mapa.set(texto, m[1]);
    }
  }
  return htmls.map((html) =>
    html.replace(/<li>([^<]+)<\/li>/g, (original, conteudo) => {
      const alvo = mapa.get(chave(conteudo));
      return alvo ? `<li><a href="#${alvo}">${conteudo}</a></li>` : original;
    })
  );
}

function formatarData(valor) {
  if (!valor) return null;
  const data = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(data.getTime())) return null;
  return {
    iso: data.toISOString().slice(0, 10),
    texto: new Intl.DateTimeFormat('pt-BR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(data),
  };
}

function tempoLeitura(markdown) {
  const texto = String(markdown)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|]/g, ' ');
  const palavras = texto.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || [];
  return Math.max(1, Math.ceil(palavras.length / 200));
}

/** Estima a altura (em px) que um bloco ocupa na coluna, para equilibrar
 *  automaticamente as duas colunas sem precisar do marcador no Markdown. */
function pesoBloco(token) {
  if (!token || token.type === 'space' || token.type === 'def') return 0;

  const linhasDeTexto = (texto, caracteresPorLinha = 56) => {
    const limpo = String(texto || '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]*>/g, ' ')
      .replace(/[*_`~>#|]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return Math.max(1, Math.ceil(limpo.length / caracteresPorLinha));
  };

  if (token.type === 'heading') {
    return token.depth === 2 ? 115 : token.depth === 3 ? 92 : 70;
  }
  if (token.type === 'paragraph') {
    // Legendas/fontes de imagem ficam dentro da figura e são mais baixas.
    if (/<small\b/i.test(token.text)) return 52;
    return linhasDeTexto(token.text) * 32 + 24;
  }
  if (token.type === 'list') {
    let peso = 24;
    for (const item of token.items || []) {
      peso += linhasDeTexto(item.text, 52) * 32 + 6;
    }
    return peso;
  }
  if (token.type === 'code') {
    return token.text.split('\n').length * 27 + 90;
  }
  if (token.type === 'blockquote') {
    return linhasDeTexto(token.text, 50) * 32 + 48;
  }
  if (token.type === 'table') {
    const linhas = (token.header?.length ? 1 : 0) + (token.rows?.length || 0);
    return linhas * 42 + 24;
  }
  if (token.type === 'hr') return 40;
  if (token.type === 'html') {
    if (/^<img\b/i.test(token.text)) {
      const src = (token.text.match(/\bsrc="([^"]+)"/i) || [])[1];
      const dims = src ? dimensoesImagem(src) : null;
      if (dims?.width && dims?.height) {
        return Math.round((608 * dims.height) / dims.width) + 24;
      }
      return 360;
    }
    if (/^<(video|iframe)\b/i.test(token.text)) return 360;
    return linhasDeTexto(token.text) * 32 + 24;
  }
  return linhasDeTexto(token.raw) * 32 + 24;
}

/** Divide o Markdown em duas colunas. Se houver <!-- coluna -->, respeita
 *  a divisão manual; senão escolhe o título mais próximo do meio do artigo. */
function dividirColunas(markdown) {
  if (MARCADOR_COLUNA.test(markdown)) {
    const [coluna1, ...resto] = markdown.split(MARCADOR_COLUNA);
    return [coluna1, resto.join('\n')];
  }

  const tokens = marked.lexer(markdown);
  const pesos = tokens.map(pesoBloco);
  const total = pesos.reduce((soma, peso) => soma + peso, 0);
  if (!total) return [markdown, ''];

  const ALTURA_TOPO = 150; // título + metadados na primeira coluna
  let melhor = null;
  let acumulado = ALTURA_TOPO;

  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i];
    const temConteudoAntes = tokens.slice(0, i).some((t) => t.type !== 'space');
    const anterior = tokens.slice(0, i).reverse().find((t) => t.type !== 'space');
    // Não separa uma imagem da legenda/fonte que vem logo depois.
    const separaImagem =
      anterior?.type === 'html' && /^<img\b/i.test(anterior.text);
    const ehTitulo =
      token.type === 'heading' && token.depth >= 2 && token.depth <= 4;

    if (temConteudoAntes && token.type !== 'space' && (ehTitulo || !separaImagem)) {
      const esquerda = acumulado;
      const direita = total - (acumulado - ALTURA_TOPO);
      // Prefere quebrar em títulos; blocos no meio de uma seção só são
      // escolhidos quando deixam as colunas bem mais equilibradas.
      const penalidade = ehTitulo
        ? token.depth === 2
          ? 0
          : token.depth === 3
            ? 60
            : 160
        : 900;
      const pontuacao = Math.abs(esquerda - direita) + penalidade;
      if (!melhor || pontuacao < melhor.pontuacao) {
        melhor = { indice: i, pontuacao };
      }
    }
    acumulado += pesos[i];
  }

  if (!melhor) return [markdown, ''];
  const raws = tokens.map((t) => t.raw);
  return [
    raws.slice(0, melhor.indice).join('').trim(),
    raws.slice(melhor.indice).join('').trim(),
  ];
}

/** Aplica o highlight.js aos blocos de código antes de renderizar os tokens
 *  (o marked.lexer não executa o walkTokens do marked-highlight). */
function destacarBlocos(tokens) {
  marked.walkTokens(tokens, (token) => {
    if (token.type !== 'code') return;
    const lang = ((token.lang || '').match(/\S*/) || [''])[0];
    const linguagem = hljs.getLanguage(lang) ? lang : 'plaintext';
    token.text = hljs.highlight(token.text, { language: linguagem, ignoreIllegals: true }).value;
    token.escaped = true;
  });
  return tokens;
}

/** Markdown → HTML mantendo uma <section> para cada título "## " (igual ao artigo original).
 *  Também devolve os títulos "## " (sem os subtítulos "###"/"####") com âncoras para o menu. */
function renderColuna(markdown, ids) {
  const tokens = destacarBlocos(marked.lexer(markdown.trim()));
  const antes = [];
  const secoes = [];
  const titulos = [];
  let atual = null;

  for (const token of tokens) {
    if (token.type === 'heading' && token.depth === 2) {
      const texto = token.text.replace(/[*_`~]/g, '').trim();
      const base = slugify(texto) || 'secao';
      let id = base;
      let n = 2;
      while (ids.has(id)) id = `${base}-${n++}`;
      ids.add(id);

      titulos.push({ id, texto });
      atual = [token];
      secoes.push(atual);
    } else if (atual) {
      atual.push(token);
    } else {
      antes.push(token);
    }
  }

  let html = antes.length ? marked.parser(antes).trim() : '';
  secoes.forEach((secao, i) => {
    const [cabecalho, ...corpo] = secao;
    const { id, texto } = titulos[i];
    const textoHtml = marked.parseInline(cabecalho.text).trim();
    const corpoHtml = corpo.length ? marked.parser(corpo).trim() : '';
    html += `${html ? '\n' : ''}<section>\n<h2 id="${id}">${textoHtml}${linkAncora(id, texto)}</h2>${corpoHtml ? `\n${corpoHtml}` : ''}\n</section>`;
  });
  return { html: finalizarHtml(html, ids), titulos };
}

function nomeDaPagina(data, arquivoMd) {
  if (data.arquivo) {
    const nome = String(data.arquivo);
    return nome.endsWith('.html') ? nome : `${nome}.html`;
  }
  const base = path.basename(arquivoMd, '.md');
  return `artigo-${slugify(data.slug || base)}.html`;
}

/** Lista todos os .md de posts/, inclusive dentro de subpastas (ex.: desenvolvimento/rust). */
function listarMarkdown(pasta) {
  if (!fs.existsSync(pasta)) return [];
  const encontrados = [];
  for (const entrada of fs.readdirSync(pasta, { withFileTypes: true })) {
    if (entrada.name.startsWith('.')) continue;
    const caminho = path.join(pasta, entrada.name);
    if (entrada.isDirectory()) {
      encontrados.push(...listarMarkdown(caminho));
    } else if (entrada.isFile() && entrada.name.endsWith('.md')) {
      encontrados.push(path.relative(POSTS, caminho).split(path.sep).join('/'));
    }
  }
  return encontrados;
}

function preencher(template, variaveis) {
  return template.replace(/\{\{(\w+)\}\}/g, (original, chave) =>
    Object.hasOwn(variaveis, chave) ? variaveis[chave] : original
  );
}

function acharChrome() {
  const candidatos = [
    process.env.CHROME_PATH,
    process.env.CHROME_BIN,
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
  ].filter(Boolean);

  for (const bin of candidatos) {
    try {
      execFileSync(bin, ['--version'], { stdio: 'ignore' });
      return bin;
    } catch {
      // tenta o próximo
    }
  }
  return null;
}

function gerarPdfs(paginas) {
  const pasta = path.join(DIST, 'assets', 'pdfs');
  fs.mkdirSync(pasta, { recursive: true });
  console.log('\nGerando PDFs...');

  for (const pagina of paginas) {
    const destino = path.join(pasta, pagina.pdf);
    // Cópia temporária para impressão: carrega todas as imagens de imediato
    // (o HTML normal mantém loading="lazy" para a navegação).
    const temporario = path.join(DIST, `.impressao-${pagina.saida}`);
    let htmlImpressao = fs.readFileSync(pagina.origem, 'utf8');
    htmlImpressao = htmlImpressao
      .replace(/\bloading="lazy"/g, 'loading="eager"')
      .replace(/\bdecoding="async"/g, 'decoding="sync"');
    fs.writeFileSync(temporario, htmlImpressao);
    try {
      execFileSync(
        chrome,
        [
          '--headless=new',
          '--no-sandbox',
          '--disable-gpu',
          '--no-pdf-header-footer',
          '--virtual-time-budget=8000',
          `--print-to-pdf=${destino}`,
          pathToFileURL(temporario).href,
        ],
        { stdio: ['ignore', 'ignore', 'pipe'] }
      );
    } catch (erro) {
      const detalhe = erro.stderr ? erro.stderr.toString().trim().split('\n').slice(-5).join('\n') : erro.message;
      throw new Error(`Falha ao gerar o PDF de ${pagina.saida}:\n${detalhe}`);
    } finally {
      fs.rmSync(temporario, { force: true });
    }
    const kb = Math.round(fs.statSync(destino).size / 1024);
    console.log(`- dist/assets/pdfs/${pagina.pdf} (${kb} KB)`);
  }
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

for (const item of ['css', 'js', 'assets']) {
  fs.cpSync(path.join(SRC, item), path.join(DIST, item), { recursive: true });
}

// Tudo que estiver em src/pages/ vai para a raiz do site em dist/
for (const item of fs.readdirSync(path.join(SRC, 'pages'))) {
  fs.cpSync(path.join(SRC, 'pages', item), path.join(DIST, item), { recursive: true });
}

// PDF.js é usado para pré-visualizar o PDF no celular (onde o iframe nativo
// não funciona direito); os arquivos do pacote vão para dist/assets/pdfjs/.
const PDFJS_BUILD = path.join(ROOT, 'node_modules', 'pdfjs-dist', 'legacy', 'build');
const PDFJS_DIST = path.join(DIST, 'assets', 'pdfjs');
fs.mkdirSync(PDFJS_DIST, { recursive: true });
for (const arquivo of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
  fs.copyFileSync(path.join(PDFJS_BUILD, arquivo), path.join(PDFJS_DIST, arquivo));
}

const arquivosMd = listarMarkdown(POSTS).sort();

if (!arquivosMd.length) {
  console.warn('Aviso: nenhum post encontrado em posts/.');
}

// Lê e valida todos os posts
const posts = [];

for (const arquivoMd of arquivosMd) {
  const fonte = fs.readFileSync(path.join(POSTS, arquivoMd), 'utf8');
  const { data, content } = matter(fonte);

  if (data.rascunho === true) {
    console.log(`- rascunho ignorado: posts/${arquivoMd}`);
    continue;
  }

  if (!data.titulo) {
    throw new Error(`posts/${arquivoMd}: o front matter precisa ter "titulo".`);
  }

  const tipoNome = data.tipo || 'desenvolvimento';
  const tipo = TIPOS[tipoNome];
  if (!tipo) {
    throw new Error(`posts/${arquivoMd}: "tipo" inválido ("${tipoNome}"). Use "design" ou "desenvolvimento".`);
  }

  const [coluna1, coluna2] = dividirColunas(content);
  const saida = nomeDaPagina(data, arquivoMd);
  const pdf = `${path.basename(saida, '.html')}.pdf`;

  posts.push({
    arquivoMd,
    titulo: data.titulo,
    data: data.data,
    tipo,
    coluna1,
    coluna2,
    saida,
    pdf,
  });
}

// Ordem de geração: mais recentes primeiro; em caso de empate, pelo nome do arquivo
posts.sort((a, b) => {
  const da = a.data ? new Date(a.data).getTime() : 0;
  const db = b.data ? new Date(b.data).getTime() : 0;
  if (db !== da) return db - da;
  return a.arquivoMd.localeCompare(b.arquivoMd);
});

const paginas = [];
console.log('Gerando páginas...');

for (const post of posts) {
  const botaoBaixar = gerarPdf
    ? `<a class="baixar" href="assets/pdfs/${post.pdf}" download data-pdf-preview aria-label="Pré-visualizar o PDF antes de baixar" title="Pré-visualizar PDF">\n    <img src="assets/icons/baixar-icon.svg" alt="">\n  </a>`
    : `<button type="button" class="baixar" onclick="window.print()" aria-label="Salvar artigo em PDF" title="Salvar em PDF">\n    <img src="assets/icons/baixar-icon.svg" alt="">\n  </button>`;
  const pdfPreview = gerarPdf
    ? `<dialog class="pdf-preview" aria-labelledby="pdf-preview-titulo">
    <div class="pdf-preview-topo">
      <span class="pdf-preview-titulo" id="pdf-preview-titulo">Pré-visualização do PDF</span>
      <div class="pdf-preview-acoes">
        <a class="pdf-preview-baixar" href="assets/pdfs/${post.pdf}" download>Baixar PDF</a>
        <button type="button" class="pdf-preview-fechar" aria-label="Fechar pré-visualização" autofocus>Fechar</button>
      </div>
    </div>
    <iframe class="pdf-preview-quadro" title="Pré-visualização do PDF: ${escapeHtml(post.titulo)}"></iframe>
    <div class="pdf-preview-paginas" hidden></div>
  </dialog>`
    : '';

  // O menu lista apenas o título do artigo (#) e as seções (##);
  // os subtítulos (###/####) ficam de fora.
  const ids = new Set(['topo']);
  const c1 = renderColuna(post.coluna1, ids);
  const c2 = renderColuna(post.coluna2, ids);
  const [coluna1Html, coluna2Html] = vincularItensDeLista([c1.html, c2.html]);

  const menuTitulos = [{ id: 'topo', texto: post.titulo }, ...c1.titulos, ...c2.titulos]
    .map((t) => `<a href="#${t.id}">${escapeHtml(t.texto)}</a>`)
    .join('\n        ');

  const dataFormatada = formatarData(post.data);
  const minutos = tempoLeitura(`${post.coluna1}\n${post.coluna2}`);
  const metaPartes = [];
  if (dataFormatada) {
    metaPartes.push(`<time datetime="${dataFormatada.iso}">${escapeHtml(dataFormatada.texto)}</time>`);
  }
  metaPartes.push(`<span>${escapeHtml(post.tipo.rotulo)}</span>`);
  metaPartes.push(`<span>${minutos} min de leitura</span>`);
  const meta = `<p class="artigo-meta">\n${metaPartes.join('\n')}\n</p>`;

  const html = preencher(TEMPLATE, {
    titulo: escapeHtml(post.titulo),
    bodyAttrs: post.tipo.bodyAttrs,
    botaoBaixar,
    pdfPreview,
    menuTitulos,
    meta,
    voltar: post.tipo.voltar,
    coluna1: coluna1Html,
    coluna2: coluna2Html,
  });

  const origem = path.join(DIST, post.saida);
  fs.writeFileSync(origem, html);
  paginas.push({ saida: post.saida, pdf: post.pdf, origem });
  console.log(`- posts/${post.arquivoMd} → dist/${post.saida}${gerarPdf ? ` (PDF: assets/pdfs/${post.pdf})` : ''}`);
}

if (gerarPdf && paginas.length) {
  gerarPdfs(paginas);
}

console.log(`\nPronto! Site gerado em dist/ (${paginas.length} artigo${paginas.length === 1 ? '' : 's'}).`);
