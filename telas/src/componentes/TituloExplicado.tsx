import { type FocusEvent, type PointerEvent as ToqueDoReact, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { JANELA_DE_TROCA } from '../../../shared/painel/src/analises/index.ts';
import { useT } from '../nucleo/lingua';
import { conversao as C } from '../textos/conversao';
import { jogadores as J } from '../textos/jogadores';
import { classes } from './classes';
import { IconeAjuda, IconeChevron } from './Icones';
import { encaixarDica } from './lugarDaDica';

/** As contas que têm explicação: o nome e a explicação de cada uma são os mesmos em todo lugar (o `roundGanho` é o `round` com o nome da tela do jogador). */
const CONTAS = {
  opk: { nome: C.deOpk, curto: C.deOpkCurta, explica: C.deOpkExplica },
  round: { nome: C.deRound, curto: C.deRoundCurta, explica: C.deRoundExplica },
  roundGanho: { nome: C.roundGanho, curto: C.roundGanho, explica: C.deRoundExplica },
  roundPerdido: { nome: C.roundPerdido, curto: C.roundPerdido, explica: C.roundPerdidoExplica },
  kost: { nome: J.kost, curto: J.kost, explica: J.kostExplica },
  troca: { nome: J.trade, curto: J.trade, explica: J.tradeExplica },
} as const;
export type ContaExplicada = keyof typeof CONTAS;

/** O que abriu o balão: passar o mouse, chegar pelo teclado, ou tocar. Aberto pelo mouse ou pelo teclado, ele não recebe o clique, que vai para o botão que estiver embaixo dele. */
type Como = 'mouse' | 'foco' | 'toque';

/** Fecha o balão que está aberto: só um por vez na tela. */
let fecharOAberto: (() => void) | null = null;

/** O título ainda aparece: não saiu da tela nem está embaixo do menu do topo. */
function naTela(titulo: HTMLElement): boolean {
  const { left, top, width, height } = titulo.getBoundingClientRect();
  const naFrente = document.elementFromPoint(left + width / 2, top + height / 2);
  return !!naFrente && !naFrente.closest('.topo');
}

interface Props {
  qual: ContaExplicada;
  /** O nome curto, onde a coluna é estreita. */
  curto?: boolean;
  /** O nome já está desenhado ao lado (o radar): aqui só o sinal de ajuda, e o nome para o leitor de tela. */
  soAjuda?: boolean;
  /** Título que ordena uma tabela: tocar no nome ordena, e o sinal de ajuda ao lado abre a explicação. */
  aoOrdenar?: () => void;
}

/** O nome de uma das contas, com o balão que explica: passar o mouse, chegar pelo teclado ou tocar. */
export function TituloExplicado({ qual, curto = false, soAjuda = false, aoOrdenar }: Props) {
  const t = useT();
  const id = useId();
  const [como, setComo] = useState<Como | null>(null);
  const caixa = useRef<HTMLSpanElement>(null);
  const balao = useRef<HTMLDivElement>(null);
  const conta = CONTAS[qual];

  useLayoutEffect(() => {
    if (!como) return;
    const fechar = () => setComo(null);
    fecharOAberto?.();
    fecharOAberto = fechar;
    const encaixar = () => {
      const { x, y, width, bottom } = caixa.current!.getBoundingClientRect();
      // no título de uma coluna, o balão fica acima da linha toda: os outros têm mais linhas, e ele tamparia o "i" deles
      const alto = caixa.current!.closest('thead')?.getBoundingClientRect().top ?? y;
      encaixarDica(balao.current!, new DOMRect(x, alto, width, bottom - alto));
    };
    encaixar();
    // chegar num título pelo teclado rola a tela até ele: o balão vai junto, até o título sair da tela; nos outros casos, rolar tira o balão
    const aoRolar = () => (como === 'foco' && naTela(caixa.current!) ? encaixar() : fechar());
    const aoTocar = (e: PointerEvent) => {
      if (e.target instanceof Node && !caixa.current?.contains(e.target) && !balao.current?.contains(e.target)) fechar();
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar();
    };
    window.addEventListener('scroll', aoRolar, { passive: true, capture: true });
    window.addEventListener('resize', encaixar);
    document.addEventListener('pointerdown', aoTocar);
    document.addEventListener('keydown', aoTeclar);
    return () => {
      if (fecharOAberto === fechar) fecharOAberto = null;
      window.removeEventListener('scroll', aoRolar, { capture: true });
      window.removeEventListener('resize', encaixar);
      document.removeEventListener('pointerdown', aoTocar);
      document.removeEventListener('keydown', aoTeclar);
    };
  }, [como]);

  const aoRedor = {
    onPointerEnter: (e: ToqueDoReact) => {
      if (e.pointerType === 'mouse') setComo('mouse');
    },
    onPointerLeave: (e: ToqueDoReact) => {
      if (e.pointerType === 'mouse') setComo(null);
    },
    onFocus: (e: FocusEvent) => {
      if (e.target.matches(':focus-visible')) setComo('foco');
    },
    onBlur: () => setComo((c) => (c === 'mouse' ? c : null)),
  };
  // com o mouse em cima, o balão já está aberto e o clique não muda nada
  const alternar = () => setComo((c) => (c === 'mouse' ? c : c === 'toque' ? null : 'toque'));
  const nome = t(curto ? conta.curto : conta.nome);
  return (
    <span className={classes('explica', qual, aoOrdenar && 'ordena')} ref={caixa} {...aoRedor}>
      {aoOrdenar ? (
        <>
          <button type="button" aria-describedby={id} onClick={aoOrdenar}>
            {nome}
            <IconeChevron />
          </button>
          {/* só para o dedo e o mouse: pelo teclado, o balão já abre no título, e o leitor de tela o lê ali */}
          <button type="button" className="explica-ajuda" tabIndex={-1} aria-hidden="true" onClick={alternar}>
            <IconeAjuda />
          </button>
        </>
      ) : (
        <button type="button" aria-describedby={id} onClick={alternar}>
          {soAjuda ? <span className="so-leitor">{nome}</span> : nome}
          <IconeAjuda />
        </button>
      )}
      {createPortal(
        <div className={classes('dica explica-dica', como)} role="tooltip" id={id} ref={balao} hidden={!como}>
          <strong>{t(conta.nome)}</strong>
          <p>{t(conta.explica, { s: JANELA_DE_TROCA })}</p>
        </div>,
        document.body,
      )}
    </span>
  );
}
