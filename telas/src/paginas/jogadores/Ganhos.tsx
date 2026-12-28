import type { ReactNode } from 'react';
import { Trilho } from '../../componentes/Barras';
import { Dobra } from '../../componentes/Dobra';
import { IconeTrofeu } from '../../componentes/Icones';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { jogadores as T } from '../../textos/jogadores';
import type { ContasDoJogador } from './contas';

/** O que muda nos rounds ganhos e nos perdidos, lado a lado. */
export function Ganhos({ contas }: { contas: ContasDoJogador }) {
  const t = useT();
  const { lingua } = useLingua();
  const { ganhos: w, perdidos: l, parteDasKillsPerdidas } = contas.ganhos;
  const linha = (rotulo: ReactNode, a: number, b: number) => {
    const max = Math.max(a, b) || 1;
    return (
      <li>
        <b className="gp-v w">{numero(a, 2, lingua)}</b>
        <span className="gp-b w" aria-hidden="true">
          <Trilho valor={a / max} cor="bom" />
        </span>
        <span className="gp-n">{rotulo}</span>
        <span className="gp-b l" aria-hidden="true">
          <Trilho valor={b / max} cor="ruim" />
        </span>
        <b className="gp-v l">{numero(b, 2, lingua)}</b>
      </li>
    );
  };
  const tem = w.rounds + l.rounds > 0;
  return (
    <Dobra
      classe="g-ganhos"
      titulo={t(T.ganhosXPerdidos)}
      icone={<IconeTrofeu />}
      resumo={tem ? t(T.ratingGanhoEPerdido, { w: numero(w.rating, 2, lingua), l: numero(l.rating, 2, lingua) }) : t(T.semRounds)}
    >
      {!tem ? (
        <p className="sem-grafico">{t(T.semRounds)}</p>
      ) : (
        <>
          <div className="gp-topo">
            <span className="w">
              <strong>{t(T.ganhos)}</strong>
              {t(T.nRounds, { n: w.rounds })}
            </span>
            <span className="l">
              <strong>{t(T.perdidos)}</strong>
              {t(T.nRounds, { n: l.rounds })}
            </span>
          </div>
          <ul className="gp">
            {linha(t(T.rating), w.rating, l.rating)}
            {linha(t(T.killsPorRoundCurto), w.killsPorRound, l.killsPorRound)}
            {linha(t(T.mortesPorRound), w.mortesPorRound, l.mortesPorRound)}
            {linha(t(T.kd), w.kd, l.kd)}
          </ul>
          <p className="nota">{t(T.parteDasKillsPerdidas, { p: porCento(parteDasKillsPerdidas, 0, lingua) })}</p>
        </>
      )}
    </Dobra>
  );
}
