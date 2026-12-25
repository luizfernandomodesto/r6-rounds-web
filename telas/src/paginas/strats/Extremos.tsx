/**
 * Os quadros de "Overview": as melhores strats e as piores, com a winrate, os primeiros duelos e quantas vezes foram feitas.
 * Ataque e defesa nunca dividem um quadro: com os dois lados, ataque à esquerda e defesa à direita; com um lado só, melhores e piores lado a lado.
 */
import { Fragment, type ReactNode, useId, useState } from 'react';
import { bombCurto, type Lado } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeAviso, IconeTrofeu } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import type { Ordem } from '../../componentes/ordem';
import { Par } from '../../componentes/Par';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { WinrateDaStrat } from '../../componentes/WinrateDaStrat';
import { useT } from '../../nucleo/lingua';
import { strats as T } from '../../textos/strats';
import { doLado, extremosDasStrats, type Strat } from './contas';

/** Quantas aparecem antes de "Show All": com quatro quadros, menos em cada um, para os quatro caberem na tela. */
const NO_TOPO = { um: 10, dois: 5 };

interface PropsDaColuna {
  tom: 'bom' | 'ruim';
  lado: Lado;
  noTopo: number;
  titulo: string;
  icone: ReactNode;
  strats: readonly Strat[];
  minimo: number;
  aoAbrir: ((s: Strat) => void) | undefined;
}

function ColunaDeStrats({ tom, lado, noTopo, titulo, icone, strats, minimo, aoAbrir }: PropsDaColuna) {
  const t = useT();
  const id = useId();
  const [tudo, setTudo] = useState(false);
  const inicial: Ordem = { id: 'winrate', sentido: tom === 'bom' ? 'descending' : 'ascending' };
  const colunas: Coluna<Strat>[] = [
    {
      id: 'strat',
      titulo: t(T.strat),
      valor: (s) => s.strat,
      celula: (s) => {
        const nome = (
          <>
            <Miniatura mapa={s.mapa} />
            <span>
              <b>{s.strat}</b>
              <small>
                {s.mapa}, {bombCurto(s.bomb) || t(T.semBomb)}
              </small>
            </span>
          </>
        );
        return aoAbrir ? (
          <button type="button" className="strat-bt" onClick={() => aoAbrir(s)}>
            {nome}
          </button>
        ) : (
          <span className="strat-bt linha-item">{nome}</span>
        );
      },
    },
    { id: 'winrate', titulo: t(T.winrate), valor: (s) => s.winPctDecididos, celula: (s) => <WinrateDaStrat s={s} sempreComCor />, classe: 'p' },
    { id: 'duelos', titulo: t(T.duelos), valor: (s) => s.geral.opk - s.geral.opd, celula: (s) => <Par ganhos={s.geral.opk} perdidos={s.geral.opd} /> },
    { id: 'vezes', titulo: t(T.vezes), valor: (s) => s.vezes, celula: (s) => s.vezes, classe: 'c-vezes' },
  ];
  return (
    <section className={classes('cartao', 'extremo', 'do-lado', lado, tom)}>
      <div className="cab">
        <h2>
          {icone}
          {titulo}
        </h2>
        <span className="nota">{t(T.feitasPeloMenos, { n: minimo })}</span>
      </div>
      {strats.length === 0 ? (
        <p className="sem-grafico">{t(T.nada)}</p>
      ) : (
        <div id={id}>
          <Tabela rotulo={titulo} classe="mapas tab-strats tab-extremos" linhas={strats} chave={(s) => s.chave} inicial={inicial} colunas={colunas} ate={tudo ? strats.length : noTopo} />
        </div>
      )}
      {strats.length > noTopo && (
        <Botao aria-expanded={tudo} aria-controls={id} onClick={() => setTudo((v) => !v)}>
          {tudo ? t(T.soAsPrimeiras, { n: noTopo }) : t(T.verTodas, { n: strats.length })}
        </Botao>
      )}
    </section>
  );
}

interface Props {
  strats: readonly Strat[];
  /** Os lados na tela, o ataque primeiro. */
  lados: readonly Lado[];
  /** O que a pessoa escolheu no filtro (0 = o site escolhe, para cada lado). */
  minimo: number;
  /** Com a lista na tela, tocar numa strat abre ela na lista. */
  aoAbrir: ((s: Strat) => void) | undefined;
}

export function Extremos({ strats, lados, minimo, aoAbrir }: Props) {
  const t = useT();
  const noTopo = lados.length > 1 ? NO_TOPO.dois : NO_TOPO.um;
  return (
    <div className={classes('g-extremos', lados.length > 1 && 'dois')}>
      {lados.map((lado) => {
        const e = extremosDasStrats(doLado(strats, lado), minimo);
        const comum = { lado, noTopo, minimo: e.minimo, aoAbrir };
        return (
          <Fragment key={lado}>
            <ColunaDeStrats {...comum} tom="bom" titulo={t(lado === 'atk' ? T.melhoresAtk : T.melhoresDef)} icone={<IconeTrofeu />} strats={e.melhores} />
            <ColunaDeStrats {...comum} tom="ruim" titulo={t(lado === 'atk' ? T.pioresAtk : T.pioresDef)} icone={<IconeAviso />} strats={e.piores} />
          </Fragment>
        );
      })}
    </div>
  );
}
