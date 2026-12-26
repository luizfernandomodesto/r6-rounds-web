import { type ReactNode, useState } from 'react';
import { BarraWDL, Trilho } from '../../componentes/Barras';
import { classes } from '../../componentes/classes';
import { IconeAlvo, IconeAtaque, IconeDefesa, IconeTrofeu } from '../../componentes/Icones';
import type { Ordem } from '../../componentes/ordem';
import { Par } from '../../componentes/Par';
import { Seg } from '../../componentes/Seg';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useNoCelular, useTelaMedia } from '../../nucleo/useTelaEstreita';
import { useVisao } from '../../nucleo/visao';
import { tabelas as T } from '../../textos/tabelas';
import { chaveDaLinha, coluna, type Linha, linhasDasTabelas, useColunaDoMapa } from './colunas';
import type { ContasDoInicio } from './contas';

type Grupo = 'geral' | 'atk' | 'def' | 'opens';

/** De quem é cada grupo de colunas na tela de visibilidade. */
const GRUPOS = [
  { id: 'geral', quadrado: 'inicio.mapas', nome: T.geral, curto: T.geral, icone: <IconeTrofeu /> },
  { id: 'atk', quadrado: 'inicio.lados', nome: T.ataque, curto: T.ataque, icone: <IconeAtaque /> },
  { id: 'def', quadrado: 'inicio.lados', nome: T.defesa, curto: T.defesa, icone: <IconeDefesa /> },
  { id: 'opens', quadrado: 'inicio.opens', nome: T.opens, curto: T.opensCurto, icone: <IconeAlvo /> },
] as const;

/** A coluna que manda em cada grupo: o maior primeiro. */
const PRINCIPAL: Record<Grupo, Ordem> = {
  geral: { id: 'wp', sentido: 'descending' },
  atk: { id: 'atkp', sentido: 'descending' },
  def: { id: 'defp', sentido: 'descending' },
  opens: { id: 'og', sentido: 'descending' },
};

const parte = (a: number, b: number): number => (a + b ? a / (a + b) : 0);

/**
 * As três tabelas por mapa da Homepage da planilha ("Map Winrate", "Side Winrate" e "Opens") numa só: uma linha por mapa e uma faixa
 * de cor por grupo. No celular, um grupo por vez.
 */
export function MapRanking({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const { ve } = useVisao();
  const noCelular = useNoCelular();
  // abaixo de 1200 px as colunas a mais não cabem: a porcentagem vai embaixo do número
  const media = useTelaMedia();
  const grupos = GRUPOS.filter((g) => ve(g.quadrado));
  const [pedida, setPedida] = useState<Grupo>('geral');
  const [todas, setTodas] = useState(false);
  const [ordem, setOrdem] = useState<Ordem | null>(null);
  const mapa = useColunaDoMapa();
  if (grupos.length === 0) return null;

  const aba = grupos.some((g) => g.id === pedida) ? pedida : grupos[0]!.id;
  const naTela = grupos.filter((g) => !noCelular || g.id === aba);
  const linhas = linhasDasTabelas(contas);
  const { atk, def, duelos } = contas;
  const { vitorias, empates, derrotas, total, winrate } = contas.totais;
  const pct = (v: number) => porCento(v, 1, lingua);
  const soma = (f: (m: Linha) => number) => linhas.reduce((s, m) => s + f(m), 0);

  const comPct = (n: number, v: number): ReactNode => (todas && media ? <>{n}<small className="hm-sob">{pct(v)}</small></> : n);
  const doTotal = (n: number): number => (total ? n / total : 0);
  const extra = todas && !media;
  const geral = (): Coluna<Linha>[] => [
    coluna('scrims', t(T.scrims), (m) => m.scrims, (m) => comPct(m.scrims, m.scrimsPct), comPct(total, doTotal(total))),
    ...(extra ? [coluna('parte', t(T.pctScrims), (m) => m.scrimsPct, (m) => pct(m.scrimsPct), pct(doTotal(total)))] : []),
    ...(todas ? [coluna('rounds', t(T.rounds), (m) => m.rounds, (m) => m.rounds, soma((m) => m.rounds))] : []),
    coluna('w', t(T.vitorias), (m) => m.wins, (m) => m.wins, vitorias),
    coluna('d', t(T.empates), (m) => m.draws, (m) => comPct(m.draws, m.drawPct), comPct(empates, doTotal(empates))),
    ...(extra ? [coluna('dp', t(T.pctEmpates), (m) => m.drawPct, (m) => pct(m.drawPct), pct(doTotal(empates)))] : []),
    coluna('l', t(T.derrotas), (m) => m.losses, (m) => comPct(m.losses, m.lossPct), comPct(derrotas, doTotal(derrotas))),
    ...(extra ? [coluna('lp', t(T.pctDerrotas), (m) => m.lossPct, (m) => pct(m.lossPct), pct(doTotal(derrotas)))] : []),
    ...(!todas && !media
      ? [coluna('barra', t(T.resultado), (m) => m.winPct, (m) => <BarraWDL w={m.wins} d={m.draws} l={m.losses} total={m.scrims} />, <BarraWDL w={vitorias} d={empates} l={derrotas} total={total} />, 'c-wdl')]
      : []),
    coluna('wp', t(T.pctVitorias), (m) => m.winPct, (m) => <b>{pct(m.winPct)}</b>, <b>{pct(winrate)}</b>, 'c-pct'),
  ];

  const comBarra = (v: number, cor: 'atk' | 'def') => (
    <span className="celula-barra">
      <b>{pct(v)}</b>
      <Trilho valor={v} cor={cor} />
    </span>
  );
  const doLado = (lado: 'atk' | 'def'): Coluna<Linha>[] => {
    const total = lado === 'atk' ? atk : def;
    return [
      coluna(lado, t(T.ganhosEPerdidos), (m) => m[lado].w, (m) => <Par ganhos={m[lado].w} perdidos={m[lado].l} />, <Par ganhos={total.w} perdidos={total.n - total.w} />),
      coluna(`${lado}p`, t(T.pctVitorias), (m) => m[lado].winPct, (m) => comBarra(m[lado].winPct, lado), comBarra(total.valor, lado), 'p'),
    ];
  };

  const dosDuelos = (id: string, titulo: string, qual: 'geral' | 'atk' | 'def', pe: { opk: number; opd: number }, classe: string) =>
    coluna(id, titulo, (m) => parte(m.duelos[qual].opk, m.duelos[qual].opd), (m) => <Par ganhos={m.duelos[qual].opk} perdidos={m.duelos[qual].opd} />, <Par ganhos={pe.opk} perdidos={pe.opd} />, classe);
  const somaDos = (qual: 'atk' | 'def') => ({ opk: soma((m) => m.duelos[qual].opk), opd: soma((m) => m.duelos[qual].opd) });
  const opens = (): Coluna<Linha>[] => [
    dosDuelos('og', t(T.geral), 'geral', { opk: duelos.w, opd: duelos.n - duelos.w }, 'c-og'),
    dosDuelos('oa', t(T.ataque), 'atk', somaDos('atk'), 'c-atk'),
    dosDuelos('od', t(T.defesa), 'def', somaDos('def'), 'c-def'),
  ];

  const doGrupo: Record<Grupo, () => Coluna<Linha>[]> = { geral, atk: () => doLado('atk'), def: () => doLado('def'), opens };
  const porGrupo = naTela.map((g) => ({ ...g, colunas: doGrupo[g.id]().map((c, i) => ({ ...c, ...(g.id !== 'geral' && { nome: `${t(g.nome)} ${c.titulo}` }), classe: classes(`gr-${g.id}`, c.classe, i === 0 && 'g-ini') })) }));
  const comBarraNoNome = noCelular && aba === 'geral' && !todas;
  const colunaDoMapa: Coluna<Linha> = !comBarraNoNome
    ? mapa
    : {
        ...mapa,
        celula: (m) => (
          <>
            {mapa.celula(m)}
            <BarraWDL w={m.wins} d={m.draws} l={m.losses} total={m.scrims} />
          </>
        ),
      };
  const inicial = PRINCIPAL[naTela[0]!.id];
  const temGeral = naTela.some((g) => g.id === 'geral');

  return (
    <section className={classes('cartao hm-mapas', todas && temGeral && 'todas')} id="map-ranking" aria-label={t(T.ranking)}>
      <div className="cab">
        <h2>{t(T.ranking)}</h2>
        {temGeral && (
          <button type="button" className="link" aria-expanded={todas} onClick={() => setTodas(!todas)}>
            {t(todas ? T.menosColunas : T.todasAsColunas)}
          </button>
        )}
      </div>
      {noCelular && grupos.length > 1 && (
        <Seg
          rotulo={t(T.ranking)}
          valor={aba}
          aoMudar={(g) => {
            setPedida(g);
            setOrdem(null);
          }}
          opcoes={grupos.map((g) => ({ valor: g.id, nome: t(g.curto) }))}
        />
      )}
      <Tabela
        rotulo={t(T.ranking)}
        linhas={linhas}
        chave={chaveDaLinha}
        inicial={inicial}
        ordem={ordem ?? inicial}
        aoOrdenar={setOrdem}
        colunas={[colunaDoMapa, ...porGrupo.flatMap((g) => g.colunas)]}
        cabeca={
          !noCelular && (
            <tr className="hm-grupos">
              <td />
              {porGrupo.map((g) => (
                <th key={g.id} scope="colgroup" className={`gr-${g.id} g-ini`} colSpan={g.colunas.length}>
                  <span>
                    {g.icone}
                    {t(g.nome)}
                  </span>
                </th>
              ))}
            </tr>
          )
        }
      />
    </section>
  );
}
