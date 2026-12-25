import { useState } from 'react';
import { classes } from '../../componentes/classes';
import { Anel } from '../../componentes/Anel';
import { BarraWDL } from '../../componentes/Barras';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { tabelas as T } from '../../textos/tabelas';
import { chaveDaLinha, coluna, DE_A_A_Z, type Linha, linhasDasTabelas, useColunaDoMapa } from './colunas';
import type { ContasDoInicio } from './contas';
import { Grande } from './Grande';

/** "Overall Map Winrate" e "Map Winrate" da planilha: o total e cada mapa. O botão mostra todas as colunas da planilha. */
export function MapWinrate({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const [todas, setTodas] = useState(false);
  const mapa = useColunaDoMapa();
  const { vitorias, empates, derrotas, total, winrate } = contas.totais;
  const linhas = linhasDasTabelas(contas);
  const pct = (v: number) => porCento(v, 1, lingua);

  const scrims = coluna('scrims', t(T.scrims), (m) => m.scrims, (m) => m.scrims, total);
  const w = coluna('w', t(T.vitorias), (m) => m.wins, (m) => m.wins, vitorias);
  const l = coluna('l', t(T.derrotas), (m) => m.losses, (m) => m.losses, derrotas);
  const d = coluna('d', t(T.empates), (m) => m.draws, (m) => m.draws, empates);
  const wp = coluna('wp', t(T.pctVitorias), (m) => m.winPct, (m) => <b>{pct(m.winPct)}</b>, pct(winrate), 'c-pct');
  const barra = coluna('barra', t(T.resultado), (m) => m.winPct, (m) => <BarraWDL w={m.wins} d={m.draws} l={m.losses} total={m.scrims} />, <BarraWDL w={vitorias} d={empates} l={derrotas} total={total} />, 'so-pc c-wdl');
  const colunas: Coluna<Linha>[] = todas
    ? [
        mapa,
        scrims,
        coluna('parte', t(T.pctScrims), (m) => m.scrimsPct, (m) => pct(m.scrimsPct), pct(total ? 1 : 0)),
        coluna('rounds', t(T.rounds), (m) => m.rounds, (m) => m.rounds, linhas.reduce((s, m) => s + m.rounds, 0)),
        w,
        wp,
        l,
        coluna('lp', t(T.pctDerrotas), (m) => m.lossPct, (m) => pct(m.lossPct), pct(total ? derrotas / total : 0)),
        d,
        coluna('dp', t(T.pctEmpates), (m) => m.drawPct, (m) => pct(m.drawPct), pct(total ? empates / total : 0)),
      ]
    : [mapa, scrims, w, d, l, barra, wp];

  return (
    <section className={classes('cartao topo-home g-mapas', todas && 'todas')} id="map-winrate" aria-label={t(T.mapWinrate)}>
      <div className="cab">
        <h2>{t(T.mapWinrate)}</h2>
        <button type="button" className="link" aria-expanded={todas} onClick={() => setTodas((x) => !x)}>
          {t(todas ? T.menosColunas : T.todasAsColunas)}
        </button>
      </div>
      <div className="principal g-total">
        <Anel
          raio={86}
          espessura={18}
          partes={[
            { v: vitorias, cor: 'w' },
            { v: empates, cor: 'd' },
            { v: derrotas, cor: 'l' },
          ]}
          rotulo={`${porCento(winrate, 0, lingua)} ${t(I.winrate)}: ${t(I.ved, { w: vitorias, d: empates, l: derrotas })}`}
        >
          <b>
            <Grande valor={winrate} />
          </b>
        </Anel>
        <header>
          <h3>{t(I.winrate)}</h3>
          <span>{total === 1 ? t(I.umScrim) : t(I.scrims, { n: total })}</span>
        </header>
        <ul className="wdl">
          {(
            [
              ['w', vitorias, t(I.vitorias)],
              ['d', empates, t(I.empates)],
              ['l', derrotas, t(I.derrotas)],
            ] as const
          ).map(([cor, n, nome]) => (
            <li key={cor} className={cor}>
              <b>{n}</b>
              <span>{nome}</span>
            </li>
          ))}
        </ul>
      </div>
      <Tabela key={String(todas)} rotulo={t(T.mapWinrate)} linhas={linhas} chave={chaveDaLinha} inicial={DE_A_A_Z} colunas={colunas} />
    </section>
  );
}
