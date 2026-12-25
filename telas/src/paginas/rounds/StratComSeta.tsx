/** Uma strat citada: tocar no nome abre um botão que leva a Rounds só com os rounds em que ela foi feita. */
import { type MouseEvent, useLayoutEffect, useRef } from 'react';
import { IconeChevron, IconeSeta } from '../../componentes/Icones';
import { encaixarDica, lugarDoBalao } from '../../componentes/lugarDaDica';
import { useBalao } from '../../componentes/useBalao';
import { useT } from '../../nucleo/lingua';
import { cliqueDeDentro, navegar, useEndereco } from '../../nucleo/rota';
import { useVisao } from '../../nucleo/visao';
import { rounds as T } from '../../textos/rounds';
import { enderecoDosRoundsDaStrat, jaSaoOsRoundsDaStrat, type StratCitada } from './contas';

interface PropsDeIr {
  s: StratCitada;
  /** Vai para o endereço; as listas guardam antes o lugar em que estavam. */
  ir?: ((para: string) => void) | undefined;
  antes?: () => void;
  /** A tela não filtra por tier: o tier do endereço não vai junto. */
  semTier?: boolean | undefined;
}

/** O botão para os rounds da strat. O período, o tier e o adversário escolhidos vão junto. */
export function IrParaOsRounds({ s, ir = navegar, antes, semTier }: PropsDeIr) {
  const t = useT();
  const { busca } = useEndereco();
  const para = enderecoDosRoundsDaStrat(busca, s, semTier);
  return (
    <a
      className="botao suave ir-aos-rounds"
      href={para}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        if (!cliqueDeDentro(e)) return;
        e.preventDefault();
        antes?.();
        ir(para);
      }}
    >
      {t(T.roundsDaStrat)}
      <IconeSeta />
    </a>
  );
}

/** O nome da strat com a setinha. Sem para onde ir (a tela escondida, strat "?", ou a lista já é a dela), só o nome. */
export function StratComSeta({ s, ir, semTier }: Pick<PropsDeIr, 'ir' | 'semTier'> & { s: StratCitada & { situacao?: string } }) {
  const { ve } = useVisao();
  const { caminho, busca } = useEndereco();
  const { aberto, alternar, fechar, caixa, botao } = useBalao<HTMLSpanElement>({ rolarFecha: true });
  const balao = useRef<HTMLSpanElement>(null);
  const temRounds = s.strat !== '' && s.strat !== '?' && s.mapa !== '' && (s.situacao ?? 'normal') === 'normal';
  const vai = temRounds && ve('rounds.setaDaStrat') && !jaSaoOsRoundsDaStrat(caminho, busca, s);
  useLayoutEffect(() => {
    if (!aberto || !balao.current || !botao.current) return;
    // por cima de tudo: nem a linha de baixo nem a tabela que rola cortam o balão
    balao.current.showPopover?.();
    encaixarDica(balao.current, botao.current.getBoundingClientRect(), lugarDoBalao);
  }, [aberto, botao]);
  if (!vai) return <>{s.strat}</>;
  return (
    <span className="strat-seta" ref={caixa}>
      <button type="button" ref={botao} aria-expanded={aberto} onClick={alternar}>
        <span>{s.strat}</span>
        <IconeChevron />
      </button>
      {aberto && (
        <span className="balao strat-balao" popover="manual" ref={balao}>
          <IrParaOsRounds s={s} ir={ir} antes={fechar} semTier={semTier} />
        </span>
      )}
    </span>
  );
}
