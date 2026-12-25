import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Onde a faixa encosta, em px: no computador, embaixo do cabeçalho (68) com a folga dela (8); no celular o cabeçalho sai da tela e fica só a folga (6). */
const NO_COMPUTADOR = 76;
const NO_CELULAR = 6;
/** Daqui para cima o cabeçalho fica preso no alto (o mesmo corte do estilo). */
const LARGURA_DO_COMPUTADOR = 900;

interface Tamanho {
  width: number;
  height: number;
}

/**
 * Os filtros que acompanham quem rola a página: quando a linha deles ia sumir no alto, ela fica presa ali. `presa` é o tamanho que
 * a linha tinha: a caixa guarda esse lugar, e nada embaixo pula. A linha é a mesma, então um balão aberto continua aberto.
 */
export function useFaixaPresa<C extends HTMLElement>(): { caixa: RefObject<C | null>; faixa: RefObject<HTMLDivElement | null>; presa: Tamanho | null } {
  const caixa = useRef<C>(null);
  const faixa = useRef<HTMLDivElement>(null);
  const [presa, setPresa] = useState<Tamanho | null>(null);
  const [largura, setLargura] = useState(() => window.innerWidth);
  // outra largura: a linha volta ao lugar, é medida de novo e, se for o caso, fica presa outra vez (a altura muda sozinha no celular)
  useEffect(() => {
    const aoMudar = () => {
      if (window.innerWidth === largura) return;
      setPresa(null);
      setLargura(window.innerWidth);
    };
    window.addEventListener('resize', aoMudar);
    return () => window.removeEventListener('resize', aoMudar);
  }, [largura]);
  useEffect(() => {
    const onde = caixa.current;
    if (!onde) return;
    const linha = largura >= LARGURA_DO_COMPUTADOR ? NO_COMPUTADOR : NO_CELULAR;
    const olho = new IntersectionObserver(
      (vistos) => {
        const { top, width, height } = vistos[vistos.length - 1]!.boundingClientRect;
        setPresa((antes) => (top < linha ? (antes ?? { width, height }) : null));
      },
      { rootMargin: `-${linha}px 0px 0px 0px`, threshold: 1 },
    );
    olho.observe(onde);
    return () => olho.disconnect();
  }, [largura]);
  // presa, a faixa é uma linha só. Tudo não coube (língua, filtros e largura mudam): ela aperta, e o estilo diz o que sai
  useLayoutEffect(() => {
    const linha = faixa.current;
    if (!linha) return;
    linha.classList.remove('aperta');
    if (!presa) return;
    const { paddingLeft, paddingRight, columnGap } = getComputedStyle(linha);
    const partes = [...linha.children].map((e) => e.getBoundingClientRect().width).filter((w) => w > 0);
    const falta = partes.reduce((soma, w) => soma + w, (partes.length - 1) * parseFloat(columnGap)) - (linha.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight));
    linha.classList.toggle('aperta', falta > 0.5);
  });
  return { caixa, faixa, presa };
}
