/** As três tabelas da Homepage da planilha, com as mesmas colunas e os mapas de A a Z. Tocar num título ordena. */
import type { ReactNode } from 'react';
import type { LinhaDaHomepage } from '../../../../shared/painel/src/index.ts';
import { BarraWDL, Trilho } from '../../componentes/Barras';
import { Dobra } from '../../componentes/Dobra';
import { IconeAlvo, IconeDefesa, IconeMapas } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { tabelas as T } from '../../textos/tabelas';
import { type ContasDoInicio, ranking } from './contas';

type Linha = LinhaDaHomepage;
const DE_A_A_Z = { id: 'mapa', sentido: 'ascending' } as const;
const parte = (a: number, b: number): number => (a + b ? a / (a + b) : 0);
/** "68 / 52", como na planilha. */
const par = (a: number, b: number): string => `${a} / ${b}`;

export function TabelasDeMapas({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const { totais, atk, def, duelos } = contas;
  const linhas = contas.painel.mapas.filter((m) => m.scrims > 0);
  const soma = (f: (m: Linha) => number): number => linhas.reduce((s, m) => s + f(m), 0);
  const pct = (v: number) => porCento(v, 1, lingua);
  const melhor = ranking(contas.mapas, 'geral')[0];

  const mapa: Coluna<Linha> = {
    id: 'mapa',
    titulo: t(T.mapa),
    valor: (m) => m.mapa,
    celula: (m) => (
      <Link className="nome-do-mapa" para={enderecoCom(CAMINHOS.mapas, busca, { mapa: m.mapa })}>
        <Miniatura mapa={m.mapa} />
        <span>{m.mapa}</span>
      </Link>
    ),
    pe: t(T.total),
  };
  const coluna = (id: string, titulo: string, valor: (m: Linha) => number, celula: (m: Linha) => ReactNode, pe: ReactNode, classe?: string): Coluna<Linha> => ({ id, titulo, valor, celula, pe, ...(classe && { classe }) });
  const comBarra = (v: number, cor?: 'atk' | 'def') => (
    <span className="celula-barra">
      <Trilho valor={v} cor={cor} />
      <b>{pct(v)}</b>
    </span>
  );
  const chave = (m: Linha) => m.mapa;

  return (
    <>
      <Dobra titulo={t(T.mapWinrate)} classe="g-t-mapas" icone={<IconeMapas />} {...(melhor && { resumo: t(T.resumoMapa, { nome: melhor.mapa.mapa, pct: porCento(melhor.valor, 0, lingua) }) })}>
        <Tabela
          rotulo={t(T.mapWinrate)}
          linhas={linhas}
          chave={chave}
          inicial={DE_A_A_Z}
          colunas={[
            mapa,
            coluna('scrims', t(T.scrims), (m) => m.scrims, (m) => m.scrims, totais.total),
            coluna('parte', t(T.pctScrims), (m) => m.scrimsPct, (m) => pct(m.scrimsPct), pct(totais.total ? 1 : 0), 'so-pc'),
            coluna('rounds', t(T.rounds), (m) => m.rounds, (m) => m.rounds, soma((m) => m.rounds), 'so-pc'),
            coluna('w', t(T.vitorias), (m) => m.wins, (m) => m.wins, totais.vitorias, 'so-pc'),
            coluna('wp', t(T.pctVitorias), (m) => m.winPct, (m) => <b>{pct(m.winPct)}</b>, pct(totais.winrate)),
            coluna('l', t(T.derrotas), (m) => m.losses, (m) => m.losses, totais.derrotas, 'so-pc'),
            coluna('lp', t(T.pctDerrotas), (m) => m.lossPct, (m) => pct(m.lossPct), pct(totais.total ? totais.derrotas / totais.total : 0)),
            coluna('d', t(T.empates), (m) => m.draws, (m) => m.draws, totais.empates, 'so-pc'),
            coluna('dp', t(T.pctEmpates), (m) => m.drawPct, (m) => pct(m.drawPct), pct(totais.total ? totais.empates / totais.total : 0)),
            coluna('barra', t(T.resultado), (m) => m.winPct, (m) => <BarraWDL w={m.wins} d={m.draws} l={m.losses} />, <BarraWDL w={totais.vitorias} d={totais.empates} l={totais.derrotas} />, 'so-pc c-wdl'),
          ]}
        />
      </Dobra>
      <Dobra titulo={t(T.sideWinrate)} classe="g-t-lados" icone={<IconeDefesa />} resumo={t(T.resumoLado, { atk: porCento(atk.valor, 0, lingua), def: porCento(def.valor, 0, lingua) })}>
        <Tabela
          rotulo={t(T.sideWinrate)}
          linhas={linhas}
          chave={chave}
          inicial={DE_A_A_Z}
          colunas={[
            mapa,
            coluna('atk', t(T.ataque), (m) => m.atk.w, (m) => par(m.atk.w, m.atk.l), par(atk.w, atk.n - atk.w), 'c-atk'),
            coluna('atkp', '%', (m) => m.atk.winPct, (m) => comBarra(m.atk.winPct, 'atk'), pct(atk.valor), 'p c-atk'),
            coluna('def', t(T.defesa), (m) => m.def.w, (m) => par(m.def.w, m.def.l), par(def.w, def.n - def.w), 'c-def'),
            coluna('defp', '%', (m) => m.def.winPct, (m) => comBarra(m.def.winPct, 'def'), pct(def.valor), 'p c-def'),
          ]}
        />
      </Dobra>
      <Dobra titulo={t(T.opens)} classe="g-t-opens" icone={<IconeAlvo />} resumo={par(duelos.w, duelos.n - duelos.w)}>
        <Tabela
          rotulo={t(T.opens)}
          linhas={linhas}
          chave={chave}
          inicial={DE_A_A_Z}
          colunas={[
            mapa,
            coluna('geral', t(T.geral), (m) => parte(m.duelos.geral.opk, m.duelos.geral.opd), (m) => <b>{par(m.duelos.geral.opk, m.duelos.geral.opd)}</b>, par(duelos.w, duelos.n - duelos.w)),
            coluna('atk', t(T.ataque), (m) => parte(m.duelos.atk.opk, m.duelos.atk.opd), (m) => par(m.duelos.atk.opk, m.duelos.atk.opd), par(soma((m) => m.duelos.atk.opk), soma((m) => m.duelos.atk.opd)), 'c-atk'),
            coluna('def', t(T.defesa), (m) => parte(m.duelos.def.opk, m.duelos.def.opd), (m) => par(m.duelos.def.opk, m.duelos.def.opd), par(soma((m) => m.duelos.def.opk), soma((m) => m.duelos.def.opd)), 'c-def'),
          ]}
        />
      </Dobra>
    </>
  );
}
