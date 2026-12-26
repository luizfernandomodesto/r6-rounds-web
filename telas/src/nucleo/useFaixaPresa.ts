import { type RefObject, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';

/** Onde a faixa encosta, em px: no computador, embaixo do cabeçalho (68) com a folga dela (8); no celular o cabeçalho sai da tela e fica só a folga (6). */
const NO_COMPUTADOR = 76;
const NO_CELULAR = 6;
/** A altura da faixa com uma linha de botões; com duas, passa de 100. */
const UMA_LINHA = 70;
/** Os filtros da faixa. */
const FILTRO = '.escolha, .datas, .lado-seg';
const LADO = '.lado-seg';
const ABERTO = '[aria-expanded="true"]';
/** A rolagem que vem logo depois do toque é da própria página, que mudou de altura com o filtro. */
const ROLAGEM_DA_PAGINA = 400;
/** Um balão aberto, ou as datas pedidas e ainda sem nada certo escrito: a pessoa está no meio de uma escolha. */
const NO_MEIO = `${ABERTO}, .datas:is(.sem-data, :has(.campo-errado))`;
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
  /** A pessoa está num filtro da faixa. */
  const mexendo = useRef(false);
  /** Quando a pessoa tocou no lado com a faixa presa; 0 = não tocou, ou já rolou ou foi para outro lugar. */
  const noLado = useRef(0);
  const [, medirDeNovo] = useReducer((n: number) => n + 1, 0);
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
  // presa, a faixa é uma linha só. Tudo não coube (língua, filtros e largura mudam): ela aperta, e o estilo diz o que sai. Ainda não
  // coube, ou o nome da tela ficou cortado: fica justa, e sai mais. Nem assim (muitos filtros ligados numa janela estreita): fica
  // cheia, e o que está ligado vira texto, como no celular.
  // Mas não enquanto a pessoa mexe num filtro dela: ele sumiria da mão; vira texto quando ela sai dali. E com uma lista aberta nenhum
  // botão entra nem sai: a lista em que ela está marcando andaria debaixo do mouse. O que não couber desce de linha até ela fechar
  useLayoutEffect(() => {
    const linha = faixa.current;
    if (!linha) return;
    const escondia = linha.classList.contains('aperta') && !linha.classList.contains('inteira');
    const eraJusta = linha.classList.contains('justa');
    linha.classList.remove('aperta', 'inteira', 'justa', 'cheia', 'no-lado');
    if (!presa) return;
    const { paddingLeft, paddingRight, columnGap } = getComputedStyle(linha);
    const partes = [...linha.children].map((e) => e.getBoundingClientRect().width).filter((w) => w > 0);
    const falta = partes.reduce((soma, w) => soma + w, (partes.length - 1) * parseFloat(columnGap)) - (linha.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight));
    // um filtro em uso: com a lista aberta ou, no lado, o botão que acabou de ser tocado
    const aberto = linha.querySelector(ABERTO) !== null || noLado.current > 0;
    linha.classList.toggle('no-lado', noLado.current > 0);
    linha.classList.toggle('aperta', falta > 0.5 || (aberto && escondia));
    linha.classList.toggle('inteira', falta > 0.5 && aberto && !escondia);
    const duasLinhas = () => linha.clientHeight > UMA_LINHA;
    const nome = linha.querySelector('.f-tela');
    const semLugar = () => duasLinhas() || (nome !== null && nome.scrollWidth > nome.clientWidth + 1);
    linha.classList.toggle('justa', aberto ? eraJusta && escondia : falta > 0.5 && semLugar());
    linha.classList.toggle('cheia', falta > 0.5 && duasLinhas() && !mexendo.current && !noLado.current && !linha.querySelector(NO_MEIO));
  });
  useEffect(() => {
    const linha = faixa.current;
    if (!presa || !linha) return;
    const noFiltro = (e: EventTarget | null): boolean => e instanceof Element && linha.contains(e) && e.closest(FILTRO) !== null;
    const aoEntrar = (e: FocusEvent) => {
      mexendo.current = noFiltro(e.target);
    };
    // de um campo para o outro (a primeira data vale ao sair dela), por um instante o foco não está em nenhum
    const aoSair = () =>
      setTimeout(() => {
        if (!mexendo.current || noFiltro(document.activeElement)) return;
        mexendo.current = false;
        medirDeNovo();
      });
    // antes do React: quando a tela muda com o clique, a faixa já sabe que ele foi no lado
    const aoTocar = (e: MouseEvent) => {
      noLado.current = e.target instanceof Element && e.target.closest(LADO) ? performance.now() : 0;
    };
    const largarLado = () => {
      if (!noLado.current) return;
      noLado.current = 0;
      medirDeNovo();
    };
    const aoIrEmbora = (e: Event) => {
      if (!(e.target instanceof Node) || !linha.contains(e.target)) largarLado();
    };
    const aoRolar = () => {
      if (performance.now() - noLado.current > ROLAGEM_DA_PAGINA) largarLado();
    };
    // a lista fechou: agora sim a faixa se arruma
    const listas = new MutationObserver(medirDeNovo);
    listas.observe(linha, { subtree: true, attributeFilter: ['aria-expanded'] });
    linha.addEventListener('focusin', aoEntrar);
    linha.addEventListener('focusout', aoSair);
    linha.addEventListener('click', aoTocar);
    document.addEventListener('pointerdown', aoIrEmbora);
    document.addEventListener('focusin', aoIrEmbora);
    window.addEventListener('scroll', aoRolar, { passive: true });
    return () => {
      mexendo.current = false;
      noLado.current = 0;
      listas.disconnect();
      linha.removeEventListener('focusin', aoEntrar);
      linha.removeEventListener('focusout', aoSair);
      linha.removeEventListener('click', aoTocar);
      document.removeEventListener('pointerdown', aoIrEmbora);
      document.removeEventListener('focusin', aoIrEmbora);
      window.removeEventListener('scroll', aoRolar);
    };
  }, [presa]);
  return { caixa, faixa, presa };
}
