/** As duas colunas de "Overview": as melhores strats e as piores, com a winrate, os primeiros duelos e quantas vezes foram feitas. */
import { type ReactNode, useId, useState } from 'react';
import { bombCurto } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeAviso, IconeTrofeu } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import type { Ordem } from '../../componentes/ordem';
import { Par } from '../../componentes/Par';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { WinrateDaStrat } from '../../componentes/WinrateDaStrat';
import { useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { strats as T } from '../../textos/strats';
import { extremosDasStrats, type Strat } from './contas';

/** Quantas aparecem antes de "Show All". */
const NO_TOPO = 10;

interface PropsDaColuna {
  tom: 'bom' | 'ruim';
  titulo: string;
  icone: ReactNode;
  strats: readonly Strat[];
  minimo: number;
  aoAbrir: ((s: Strat) => void) | undefined;
}

function ColunaDeStrats({ tom, titulo, icone, strats, minimo, aoAbrir }: PropsDaColuna) {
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
                <span className={`lado-tag ${s.lado}`}>{t(s.lado === 'atk' ? I.atq : I.def)}</span> {s.mapa}, {bombCurto(s.bomb) || t(T.semBomb)}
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
    <section className={classes('cartao', 'extremo', tom)}>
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
          <Tabela rotulo={titulo} classe="mapas tab-strats tab-extremos" linhas={strats} chave={(s) => s.chave} inicial={inicial} colunas={colunas} ate={tudo ? strats.length : NO_TOPO} />
        </div>
      )}
      {strats.length > NO_TOPO && (
        <Botao aria-expanded={tudo} aria-controls={id} onClick={() => setTudo((v) => !v)}>
          {tudo ? t(T.soAsPrimeiras, { n: NO_TOPO }) : t(T.verTodas, { n: strats.length })}
        </Botao>
      )}
    </section>
  );
}

/** `minimo`: o que a pessoa escolheu no filtro (0 = o site escolhe). Com a lista na tela, tocar numa strat abre ela na lista. */
export function Extremos({ strats, minimo, aoAbrir }: { strats: readonly Strat[]; minimo: number; aoAbrir: ((s: Strat) => void) | undefined }) {
  const t = useT();
  const e = extremosDasStrats(strats, minimo);
  return (
    <div className="g-extremos">
      <ColunaDeStrats tom="bom" titulo={t(T.melhores)} icone={<IconeTrofeu />} strats={e.melhores} minimo={e.minimo} aoAbrir={aoAbrir} />
      <ColunaDeStrats tom="ruim" titulo={t(T.piores)} icone={<IconeAviso />} strats={e.piores} minimo={e.minimo} aoAbrir={aoAbrir} />
    </div>
  );
}
