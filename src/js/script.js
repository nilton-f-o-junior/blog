// Ordem das cenas, de cima para baixo (a navegação é circular)
const ordem = ['artigos-design', 'artigos-design-ux', 'design', 'inicio', 'desenvolvimento', 'artigos', 'artigos-colecoes', 'artigos-variaveis'];
const menu = document.querySelector('.menu');
let atual = 'inicio';

function mostrar(cena) {
  if (!ordem.includes(cena)) cena = 'inicio';
  atual = cena;
  document.body.dataset.cena = cena;
  document.querySelectorAll('.titulo').forEach((titulo) => {
    titulo.classList.toggle('ativa', titulo.dataset.cena === cena);
  });
  menu.open = false;
}

// passo: -1 para cima, +1 para baixo
function mover(passo) {
  const i = (ordem.indexOf(atual) + passo + ordem.length) % ordem.length;
  history.replaceState(null, '', '#' + ordem[i]);
  mostrar(ordem[i]);
}

// Mouse e touchpad: um gesto troca apenas uma cena,
// mesmo com a inércia que continua enviando eventos
let travado = false;
let espera;

window.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (e.ctrlKey) return;
  clearTimeout(espera);
  espera = setTimeout(() => (travado = false), 250);
  if (travado || Math.abs(e.deltaY) < 4) return;
  travado = true;
  mover(Math.sign(e.deltaY));
}, { passive: false });

// Toque: arrastar o dedo para baixo equivale a rolar para cima
let inicioY = null;
window.addEventListener('touchstart', (e) => {
  inicioY = e.touches.length === 1 ? e.touches[0].clientY : null;
}, { passive: true });

window.addEventListener('touchend', (e) => {
  if (inicioY === null) return;
  const distancia = inicioY - e.changedTouches[0].clientY;
  if (Math.abs(distancia) > 50) mover(Math.sign(distancia));
  inicioY = null;
});

// Teclado
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === 'ArrowUp' || e.key === 'PageUp') mover(-1);
  if (e.key === 'ArrowDown' || e.key === 'PageDown') mover(1);
});

// Setas da tela
document.querySelectorAll('[data-direcao]').forEach((botao) => {
  botao.addEventListener('click', () => mover(botao.dataset.direcao === 'cima' ? -1 : 1));
});

// Links do menu e endereços como index.html#design
window.addEventListener('hashchange', () => mostrar(location.hash.slice(1)));

// Fecha o menu ao clicar fora, ao escolher um link ou ao apertar Esc
const botaoMenu = menu.querySelector('summary');
const rotularMenu = () => {
  if (botaoMenu) botaoMenu.setAttribute('aria-label', menu.open ? 'Fechar menu' : 'Abrir menu');
};
menu.addEventListener('toggle', rotularMenu);
rotularMenu();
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
    if (botaoMenu) botaoMenu.focus();
  }
});

mostrar(location.hash.slice(1));
