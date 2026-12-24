/**
 * Marca o tema escuro antes da primeira pintura, para o site não abrir com um clarão branco. É um arquivo à parte porque
 * as regras de segurança não deixam script dentro do HTML. Quem muda o tema depois é src/nucleo/tema.ts (um teste confere
 * que os dois fazem o mesmo).
 */
(function () {
  var guardado = null;
  try {
    guardado = localStorage.getItem('tema');
  } catch {
    // sem armazenamento: abre no claro
  }
  if (guardado !== 'escuro') return;
  document.documentElement.setAttribute('data-tema', 'escuro');
  document.querySelector('meta[name="color-scheme"]').setAttribute('content', 'dark');
  document.querySelector('meta[name="theme-color"]').setAttribute('content', '#0E1220');
})();
