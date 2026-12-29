// Artigo: esconde os ícones fixos (menu, baixar e voltar) enquanto a página
// está rolando. A classe "rolhando" fica no <html> durante a rolagem e é
// removida pouco depois que o usuário para, fazendo os ícones reaparecerem a 70%.
(() => {
  const raiz = document.documentElement;
  const ESPERA = 300; // ms após o último evento de rolagem
  let temporizador;

  window.addEventListener(
    'scroll',
    () => {
      raiz.classList.add('rolhando');
      clearTimeout(temporizador);
      temporizador = setTimeout(() => raiz.classList.remove('rolhando'), ESPERA);
    },
    { passive: true }
  );
})();

// Menu do artigo: fecha ao clicar fora, ao escolher um link ou ao apertar Esc.
(() => {
  const menu = document.querySelector('.menu');
  if (!menu) return;

  const botao = menu.querySelector('summary');
  const rotular = () => {
    if (botao) botao.setAttribute('aria-label', menu.open ? 'Fechar menu' : 'Abrir menu');
  };
  menu.addEventListener('toggle', rotular);
  rotular();

  document.addEventListener('click', (evento) => {
    if (menu.open && !menu.contains(evento.target)) menu.open = false;
  });

  menu.querySelectorAll('nav a').forEach((link) => {
    link.addEventListener('click', () => {
      menu.open = false;
    });
  });

  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && menu.open) {
      menu.open = false;
      if (botao) botao.focus();
    }
  });
})();

// Menu do artigo: destaca a seção visível no momento (IntersectionObserver).
(() => {
  const links = new Map(
    [...document.querySelectorAll('.menu-titulos a')]
      .map((link) => [(link.getAttribute('href') || '').replace(/^#/, ''), link])
      .filter(([id]) => id)
  );
  if (!links.size || !('IntersectionObserver' in window)) return;

  const cabecalhos = [];
  links.forEach((link, id) => {
    const cabecalho = document.getElementById(id);
    if (cabecalho) cabecalhos.push(cabecalho);
  });
  if (!cabecalhos.length) return;

  let ativo = null;
  const marcar = (id) => {
    if (!id || id === ativo) return;
    ativo = id;
    links.forEach((link, chave) => {
      const ativa = chave === id;
      link.classList.toggle('ativo', ativa);
      if (ativa) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  const ALTURA_TOPO = 120; // faixa de leitura logo abaixo do topo da janela
  const ALTURA_FAIXA = 50;
  const criarObservador = () =>
    new IntersectionObserver(
      (entradas) => {
        const entrando = entradas
          .filter((entrada) => entrada.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (entrando.length) marcar(entrando[0].target.id);
      },
      {
        rootMargin: `-${ALTURA_TOPO}px 0px -${Math.max(0, window.innerHeight - ALTURA_TOPO - ALTURA_FAIXA)}px 0px`,
        threshold: 0,
      }
    );

  let observer = criarObservador();
  cabecalhos.forEach((cabecalho) => observer.observe(cabecalho));
  marcar('topo');

  let redimensionar;
  window.addEventListener('resize', () => {
    clearTimeout(redimensionar);
    redimensionar = setTimeout(() => {
      observer.disconnect();
      observer = criarObservador();
      cabecalhos.forEach((cabecalho) => observer.observe(cabecalho));
    }, 150);
  });
})();

// Blocos de código: botão de copiar.
(() => {
  const blocos = document.querySelectorAll('.bloco-codigo');
  if (!blocos.length) return;

  const copiarTexto = async (texto) => {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(texto);
        return;
      } catch {
        // sem permissão para a área de transferência: tenta o método abaixo
      }
    }
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    if (!ok) throw new Error('Não foi possível copiar');
  };

  blocos.forEach((bloco) => {
    const botao = bloco.querySelector('.copiar-codigo');
    const codigo = bloco.querySelector('pre code');
    if (!botao || !codigo) return;

    let temporizador;
    botao.addEventListener('click', async () => {
      try {
        await copiarTexto(codigo.textContent);
        botao.textContent = 'Copiado!';
        botao.classList.add('copiado');
      } catch {
        botao.textContent = 'Não foi possível copiar';
      }
      clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        botao.textContent = 'Copiar';
        botao.classList.remove('copiado');
      }, 2000);
    });
  });
})();

// PDF: clicar no botão de baixar abre a pré-visualização antes do download.
// No computador usa o visualizador nativo (iframe); em telas menores/celular,
// onde o iframe não funciona direito, renderiza as páginas com PDF.js.
(() => {
  const botao = document.querySelector('.baixar[data-pdf-preview]');
  const dialogo = document.querySelector('.pdf-preview');
  if (!botao || !dialogo || typeof dialogo.showModal !== 'function') return;

  const quadro = dialogo.querySelector('.pdf-preview-quadro');
  const paginas = dialogo.querySelector('.pdf-preview-paginas');
  const fechar = dialogo.querySelector('.pdf-preview-fechar');
  const arquivo = botao.getAttribute('href');
  const urlModulo = new URL('assets/pdfjs/pdf.min.mjs', document.baseURI).href;
  const urlWorker = new URL('assets/pdfjs/pdf.worker.min.mjs', document.baseURI).href;
  const usarPaginas = () =>
    Boolean(paginas) && window.matchMedia('(max-width: 900px), (pointer: coarse)').matches;

  let documentoPdf = null;
  let carregandoPdf = null;
  let token = 0;
  const tarefas = [];

  const cancelarRenderizacao = () => {
    token++;
    while (tarefas.length) {
      const tarefa = tarefas.pop();
      try {
        tarefa.cancel();
      } catch {
        // a tarefa já tinha terminado
      }
    }
  };

  const carregarPdf = () => {
    if (documentoPdf) return Promise.resolve(documentoPdf);
    if (!carregandoPdf) {
      carregandoPdf = import(urlModulo)
        .then((pdfjs) => {
          pdfjs.GlobalWorkerOptions.workerSrc = urlWorker;
          return pdfjs.getDocument({ url: arquivo }).promise;
        })
        .then((documento) => {
          documentoPdf = documento;
          return documento;
        })
        .catch((erro) => {
          carregandoPdf = null;
          throw erro;
        });
    }
    return carregandoPdf;
  };

  const mostrarErro = () => {
    const aviso = document.createElement('p');
    aviso.className = 'pdf-preview-status';
    aviso.append('Não foi possível exibir a pré-visualização neste navegador. ');
    const link = document.createElement('a');
    link.href = arquivo;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Abrir PDF em nova aba';
    aviso.append(link);
    paginas.replaceChildren(aviso);
  };

  const renderizar = async () => {
    if (!paginas) return;
    cancelarRenderizacao();
    const meuToken = token;
    paginas.replaceChildren();
    const aviso = document.createElement('p');
    aviso.className = 'pdf-preview-status';
    aviso.textContent = 'Carregando pré-visualização…';
    paginas.append(aviso);

    try {
      const documento = await carregarPdf();
      if (meuToken !== token) return;

      const largura = Math.max(220, Math.min(paginas.clientWidth - 24, 760));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      let primeiro = true;

      for (let numero = 1; numero <= documento.numPages; numero++) {
        if (meuToken !== token) return;
        const pagina = await documento.getPage(numero);
        if (meuToken !== token) return;

        const base = pagina.getViewport({ scale: 1 });
        const viewport = pagina.getViewport({ scale: (largura / base.width) * dpr });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `Página ${numero} de ${documento.numPages}`);

        const tarefa = pagina.render({
          canvasContext: canvas.getContext('2d'),
          viewport,
        });
        tarefas.push(tarefa);
        await tarefa.promise;
        const indice = tarefas.indexOf(tarefa);
        if (indice !== -1) tarefas.splice(indice, 1);
        if (meuToken !== token) return;

        if (primeiro) {
          paginas.replaceChildren();
          primeiro = false;
        }
        paginas.append(canvas);
      }
    } catch (erro) {
      if (meuToken !== token || erro?.name === 'RenderingCancelledException') return;
      mostrarErro();
    }
  };

  const prepararNoCelular = () => {
    if (quadro) {
      quadro.hidden = true;
      quadro.removeAttribute('src');
    }
    if (paginas) paginas.hidden = false;
  };

  const mostrarNoCelular = () => {
    prepararNoCelular();
    renderizar();
  };

  const mostrarNoComputador = () => {
    cancelarRenderizacao();
    if (paginas) paginas.hidden = true;
    if (quadro) {
      quadro.hidden = false;
      if (!quadro.getAttribute('src')) quadro.src = arquivo;
    }
  };

  botao.addEventListener('click', (evento) => {
    if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    evento.preventDefault();
    const noCelular = usarPaginas();
    if (noCelular) prepararNoCelular();
    else mostrarNoComputador();
    dialogo.showModal();
    document.documentElement.classList.add('pdf-preview-aberta');
    if (noCelular) {
      requestAnimationFrame(() => {
        if (dialogo.open) renderizar();
      });
    }
  });

  if (fechar) fechar.addEventListener('click', () => dialogo.close());

  dialogo.addEventListener('click', (evento) => {
    if (evento.target === dialogo) dialogo.close();
  });

  dialogo.addEventListener('close', () => {
    document.documentElement.classList.remove('pdf-preview-aberta');
    cancelarRenderizacao();
  });

  let redimensionar;
  window.addEventListener('resize', () => {
    if (!dialogo.open) return;
    clearTimeout(redimensionar);
    redimensionar = setTimeout(() => {
      if (usarPaginas()) mostrarNoCelular();
      else mostrarNoComputador();
    }, 250);
  });
})();

// Imagem ampliada: clicar numa imagem do artigo abre uma visualização maior;
// clicar de novo (na imagem ou fora dela) ou apertar Esc fecha.
(() => {
  const imagens = document.querySelectorAll('.artigo img.midia');
  if (!imagens.length) return;

  const dialogo = document.createElement('dialog');
  dialogo.className = 'lightbox';
  const ampliada = document.createElement('img');
  ampliada.alt = '';
  dialogo.append(ampliada);
  document.body.append(dialogo);

  const abrir = (imagem) => {
    ampliada.src = imagem.currentSrc || imagem.src;
    ampliada.alt = imagem.alt || '';
    dialogo.showModal();
    document.documentElement.classList.add('lightbox-aberta');
  };

  dialogo.addEventListener('click', () => {
    if (dialogo.open) dialogo.close();
  });

  dialogo.addEventListener('close', () => {
    document.documentElement.classList.remove('lightbox-aberta');
    ampliada.removeAttribute('src');
  });

  imagens.forEach((imagem) => {
    imagem.tabIndex = 0;
    imagem.setAttribute('role', 'button');
    imagem.setAttribute('aria-label', 'Ampliar imagem: ' + (imagem.alt || 'imagem do artigo'));
    imagem.addEventListener('click', () => abrir(imagem));
    imagem.addEventListener('keydown', (evento) => {
      if (evento.key === 'Enter' || evento.key === ' ') {
        evento.preventDefault();
        abrir(imagem);
      }
    });
  });
})();
