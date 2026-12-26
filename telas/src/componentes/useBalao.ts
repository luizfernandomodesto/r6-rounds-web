import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

interface Balao<C extends HTMLElement> {
  aberto: boolean;
  alternar: () => void;
  /** Fecha e devolve o foco para o botão que abriu. */
  fechar: () => void;
  /** Em volta do botão e do balão: tocar fora dela fecha. */
  caixa: RefObject<C | null>;
  botao: RefObject<HTMLButtonElement | null>;
}

/** A folga entre o balão e a borda da janela. */
const FOLGA = 8;

/** Sai do campo em que a pessoa está digitando, para valer o que ela escreveu (as datas valem ao sair do campo). */
export function largarCampo(): void {
  if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
}

/**
 * Um balão preso a um botão: fecha com um toque fora, com Esc ou quando o foco sai dele; com `rolarFecha`, também quando a rolagem
 * tira o botão do lugar ou a janela muda de tamanho (o celular que gira).
 */
export function useBalao<C extends HTMLElement>({ rolarFecha = false }: { rolarFecha?: boolean } = {}): Balao<C> {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<C>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const alternar = useCallback(() => setAberto((a) => !a), []);
  const fechar = useCallback(() => {
    setAberto(false);
    botao.current?.focus();
  }, []);
  // o botão pode estar perto da borda (a fila de filtros muda com a tela, a língua e o que está ligado): o balão desliza o que faltar
  // para caber na janela. A cada desenho, porque o que se marca nele pode mudar o botão de linha
  useLayoutEffect(() => {
    const balao = caixa.current?.querySelector<HTMLElement>(':scope > .balao');
    if (!balao) return;
    balao.style.translate = 'none';
    const { left, right } = balao.getBoundingClientRect();
    const sobra = right - (document.documentElement.clientWidth - FOLGA);
    const desvio = sobra > 0 ? Math.max(-sobra, FOLGA - left) : Math.max(0, FOLGA - left);
    if (desvio !== 0) balao.style.translate = `${desvio}px`;
  });
  useEffect(() => {
    if (!aberto) return;
    const aoSair = (e: PointerEvent | FocusEvent) => {
      if (!(e.target instanceof Node) || caixa.current?.contains(e.target)) return;
      // o balão some antes de o campo perder o foco sozinho
      if (caixa.current?.contains(document.activeElement)) largarCampo();
      setAberto(false);
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar();
    };
    // o aviso de uma rolagem de antes do toque chega depois dele: só fecha quando o botão sai mesmo do lugar
    const onde = () => botao.current?.getBoundingClientRect() ?? { top: 0, left: 0 };
    const { top, left } = onde();
    const aoRolar = () => {
      const agora = onde();
      if (Math.abs(agora.top - top) + Math.abs(agora.left - left) > 4) setAberto(false);
    };
    document.addEventListener('pointerdown', aoSair);
    document.addEventListener('focusin', aoSair);
    document.addEventListener('keydown', aoTeclar);
    const aoMudarDeTamanho = () => setAberto(false);
    if (rolarFecha) {
      window.addEventListener('scroll', aoRolar, { passive: true, capture: true });
      window.addEventListener('resize', aoMudarDeTamanho);
    }
    return () => {
      document.removeEventListener('pointerdown', aoSair);
      document.removeEventListener('focusin', aoSair);
      document.removeEventListener('keydown', aoTeclar);
      window.removeEventListener('scroll', aoRolar, { capture: true });
      window.removeEventListener('resize', aoMudarDeTamanho);
    };
  }, [aberto, fechar, rolarFecha]);
  return { aberto, alternar, fechar, caixa, botao };
}
