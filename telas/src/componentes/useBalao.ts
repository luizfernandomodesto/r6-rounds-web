import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

interface Balao<C extends HTMLElement> {
  aberto: boolean;
  alternar: () => void;
  /** Fecha e devolve o foco para o botão que abriu. */
  fechar: () => void;
  /** Em volta do botão e do balão: tocar fora dela fecha. */
  caixa: RefObject<C | null>;
  botao: RefObject<HTMLButtonElement | null>;
}

/** Sai do campo em que a pessoa está digitando, para valer o que ela escreveu (as datas valem ao sair do campo). */
export function largarCampo(): void {
  if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
}

/** Um balão preso a um botão: fecha com um toque fora, com Esc ou quando o foco sai dele. */
export function useBalao<C extends HTMLElement>(): Balao<C> {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<C>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const alternar = useCallback(() => setAberto((a) => !a), []);
  const fechar = useCallback(() => {
    setAberto(false);
    botao.current?.focus();
  }, []);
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
    document.addEventListener('pointerdown', aoSair);
    document.addEventListener('focusin', aoSair);
    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('pointerdown', aoSair);
      document.removeEventListener('focusin', aoSair);
      document.removeEventListener('keydown', aoTeclar);
    };
  }, [aberto, fechar]);
  return { aberto, alternar, fechar, caixa, botao };
}
