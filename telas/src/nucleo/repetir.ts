import { PERGUNTAR_A_CADA } from './atualizado';

/** Chama agora e, com a aba à vista, de tempos em tempos e ao voltar a ela. Devolve como parar. */
export function repetirAVista(chamar: () => void): () => void {
  const seAVista = () => {
    if (document.visibilityState === 'visible') chamar();
  };
  chamar();
  const relogio = window.setInterval(seAVista, PERGUNTAR_A_CADA);
  document.addEventListener('visibilitychange', seAVista);
  return () => {
    window.clearInterval(relogio);
    document.removeEventListener('visibilitychange', seAVista);
  };
}
