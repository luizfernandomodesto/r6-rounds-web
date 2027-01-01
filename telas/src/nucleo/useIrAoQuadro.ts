/** Quem veio por um link com "#quadro" cai direto nele, assim que ele chega (`chegou`). */
import { type RefObject, useEffect } from 'react';

export function useIrAoQuadro(quadro: RefObject<HTMLElement | null>, ancora: string, chegou: boolean): void {
  useEffect(() => {
    if (!chegou || window.location.hash !== ancora) return;
    const ir = () => quadro.current?.scrollIntoView();
    ir();
    // o que fica acima pode chegar depois e empurrar o quadro: volta a ele, até a pessoa mexer na página
    const vigia = new ResizeObserver(ir);
    vigia.observe(document.body);
    const parar = new AbortController();
    const largar = () => {
      vigia.disconnect();
      parar.abort();
    };
    for (const gesto of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(gesto, largar, { signal: parar.signal, passive: true });
    return largar;
  }, [quadro, ancora, chegou]);
}
