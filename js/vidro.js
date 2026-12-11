/* Liquid glass: a refração via filtro SVG no backdrop-filter só funciona bem no Chromium.
   Nos outros navegadores o vidro fica só com desfoque e brilho (css/vidro.css). */
(function () {
  var brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  var chromium = brands.some(function (b) { return /Chromium/.test(b.brand); });
  var calmo = window.matchMedia && window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
  if (chromium && !calmo) document.documentElement.classList.add('vidro-refrata');
})();
