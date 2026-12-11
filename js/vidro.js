/* Liquid glass: refração, pílula da navegação, brilho que segue o cursor e entrada de página.
   A refração via filtro SVG no backdrop-filter só funciona bem no Chromium; nos outros
   navegadores o vidro fica com desfoque e brilho (css/vidro.css). */
(function () {
  'use strict';
  var root = document.documentElement;
  var brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  var chromium = brands.some(function (b) { return /Chromium/.test(b.brand); });
  var calmo = window.matchMedia && window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
  if (chromium && !calmo) root.classList.add('vidro-refrata');

  /* Pílula de vidro que desliza até a aba ativa da navegação. */
  function moverPilula() {
    var nav = document.querySelector('.nav');
    if (!nav || nav.hidden) return;
    var ativo = nav.querySelector('a[aria-current="page"]');
    if (!ativo || !ativo.offsetWidth) { nav.classList.remove('pilula-pronta'); return; }
    nav.style.setProperty('--pilula-x', ativo.offsetLeft + 'px');
    nav.style.setProperty('--pilula-w', ativo.offsetWidth + 'px');
    if (!nav.classList.contains('pilula-pronta')) {
      /* Primeira vez: aparece no lugar, sem deslizar desde a esquerda. */
      nav.classList.add('pilula-sem-transicao', 'pilula-pronta');
      requestAnimationFrame(function () { requestAnimationFrame(function () { nav.classList.remove('pilula-sem-transicao'); }); });
    }
  }

  /* Entrada suave do conteúdo só quando a página muda (não a cada re-renderização). */
  function entrar() {
    var app = document.getElementById('app');
    if (!app) return;
    app.classList.remove('vidro-entra');
    void app.offsetWidth;
    app.classList.add('vidro-entra');
  }

  /* Brilho especular que acompanha o ponteiro em botões e cartões de vidro. */
  var ALVO = '.btn-primary, .btn-ghost, .btn-ghost-dark, .btn-atualizar, .rede, .perfil-btn, .membro, .pasta, .deck, .sala';
  function brilho(e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var el = e.target.closest && e.target.closest(ALVO);
    if (!el) return;
    var r = el.getBoundingClientRect();
    el.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
    el.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var nav = document.querySelector('.nav');
    if (nav && window.MutationObserver) {
      new MutationObserver(function () { requestAnimationFrame(moverPilula); })
        .observe(nav, { attributes: true, subtree: true, attributeFilter: ['aria-current', 'hidden'] });
    }
    window.addEventListener('resize', moverPilula);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moverPilula);
    requestAnimationFrame(moverPilula);
    entrar();
  });
  var ultimaPagina = (location.hash.split('/')[1] || '');
  window.addEventListener('hashchange', function () {
    var pagina = (location.hash.split('/')[1] || '');
    if (pagina !== ultimaPagina || pagina === 'perfil') requestAnimationFrame(entrar);
    ultimaPagina = pagina;
  });
  document.addEventListener('pointermove', brilho, { passive: true });
})();
