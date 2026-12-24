/** A "Map Winrate" da planilha inteira, numa tela só dela. No celular vira uma lista que abre mapa por mapa. */
import { type ReactNode, useMemo, useState } from 'react';
import { adversariosDoPeriodo, formatarDia, type PainelHomepage } from '../../../../shared/painel/src/index.ts';
import { Trilho } from '../../componentes/Barras';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Vazio } from '../../componentes/Estados';
import { Filtros } from '../../componentes/Filtros';
import { IconeChevron, IconeSeta, IconeVolta } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { Seg } from '../../componentes/Seg';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom, paraAsContas, soComuns } from '../../nucleo/filtros';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { tabela as T } from '../../textos/tabela';
import { EnvioParado, Rodape, Selo } from '../comuns/Atualizado';
import { contasDoInicio, type Lado, MINIMO_DE_ROUNDS_DO_MAPA, ranking } from '../inicio/contas';
import { Grande } from '../inicio/Grande';
import type { PaginaDeDados } from '../inicio/Inicio';
import { useLinhaDosNaoContados } from '../inicio/naoContados';

type Linha = PainelHomepage['mapas'][number];

function useColunas(painel: PainelHomepage, contas: ReturnType<typeof contasDoInicio>): Coluna<Linha>[] {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const pct = (v: number, casas = 1) => porCento(v, casas, lingua);
  const barra = (v: number, cor: 'bom' | 'atk' | 'def') => (
    <span className="celula-barra">
      <Trilho valor={v} cor={cor} />
      <b>{pct(v)}</b>
    </span>
  );
  const g = {
    scrims: { id: 'scrims', nome: t(T.grupoScrims) },
    res: { id: 'res', nome: t(T.grupoResultados) },
    lados: { id: 'lados', nome: t(T.grupoRounds) },
    duelos: { id: 'duelos', nome: t(T.grupoDuelos) },
  };
  const { totais, atk, def, duelos } = contas;
  const total = totais.total;
  const rounds = painel.mapas.reduce((s, m) => s + m.rounds, 0);
  const coluna = (id: string, titulo: string, grupo: keyof typeof g, valor: (m: Linha) => number, celula: (m: Linha) => ReactNode, pe: ReactNode, classe?: string): Coluna<Linha> => ({
    id,
    titulo,
    grupo: g[grupo],
    valor,
    celula,
    pe,
    ...(classe && { classe }),
  });
  return [
    {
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
    },
    coluna('scrims', t(T.totalScrims), 'scrims', (m) => m.scrims, (m) => m.scrims, total),
    coluna('parte', t(T.parte), 'scrims', (m) => m.scrimsPct, (m) => pct(m.scrimsPct), pct(total ? 1 : 0)),
    coluna('rounds', t(T.rounds), 'scrims', (m) => m.rounds, (m) => m.rounds, rounds),
    coluna('w', t(T.vitorias), 'res', (m) => m.wins, (m) => m.wins, totais.vitorias),
    coluna('wp', t(T.pctVitorias), 'res', (m) => m.winPct, (m) => barra(m.winPct, 'bom'), pct(totais.winrate), 'p'),
    coluna('l', t(T.derrotas), 'res', (m) => m.losses, (m) => m.losses, totais.derrotas),
    coluna('lp', t(T.pctDerrotas), 'res', (m) => m.lossPct, (m) => pct(m.lossPct), pct(total ? totais.derrotas / total : 0)),
    coluna('d', t(T.empates), 'res', (m) => m.draws, (m) => m.draws, totais.empates),
    coluna('dp', t(T.pctEmpates), 'res', (m) => m.drawPct, (m) => pct(m.drawPct), pct(total ? totais.empates / total : 0)),
    coluna('atk', t(T.ataque), 'lados', (m) => m.atk.winPct, (m) => barra(m.atk.winPct, 'atk'), pct(atk.valor), 'p'),
    coluna('def', t(T.defesa), 'lados', (m) => m.def.winPct, (m) => barra(m.def.winPct, 'def'), pct(def.valor), 'p'),
    coluna('opk', t(T.opk), 'duelos', (m) => m.duelos.geral.opk, (m) => m.duelos.geral.opk, duelos.w),
    coluna('opd', t(T.opd), 'duelos', (m) => m.duelos.geral.opd, (m) => m.duelos.geral.opd, duelos.n - duelos.w),
  ];
}

export function TabelaDeMapas({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const { filtros, limpar } = useFiltrosComuns();
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const contas = useMemo(() => contasDoInicio(dados, filtro), [dados, filtro]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);
  const [lado, setLado] = useState<Lado>('geral');
  const colunas = useColunas(contas.painel, contas);
  const linhas = contas.painel.mapas.filter((m) => m.scrims > 0);
  const comAmostra = ranking(contas.mapas, 'geral').filter((r) => !r.poucos);
  const melhor = comAmostra[0];
  const pior = comAmostra.length > 1 ? comAmostra[comAmostra.length - 1] : undefined;
  const { periodo, totais } = contas;
  const naoContados = useLinhaDosNaoContados(contas);

  const destaque = (rotulo: string, r: typeof melhor, cor: 'bom' | 'ruim') =>
    r && (
      <div className={`cartao destaque-mapa ${cor}`}>
        <Miniatura mapa={r.mapa.mapa} tamanho="grande" />
        <span className="dm-txt">
          <span>{rotulo}</span>
          <strong>{r.mapa.mapa}</strong>
          <small>{t(I.ved, { w: r.mapa.vitorias, d: r.mapa.empates, l: r.mapa.derrotas })}</small>
        </span>
        <b>
          <Grande valor={r.valor} />
        </b>
      </div>
    );

  return (
    <>
      <Cabeca
        antes={
          <Link className="link voltar" para={CAMINHOS.inicio + soComuns(busca)}>
            <IconeVolta />
            {t(I.titulo)}
          </Link>
        }
        titulo={t(T.titulo)}
        sub={
          <>
            {periodo && t(I.periodo, { inicio: formatarDia(periodo.inicio), fim: formatarDia(periodo.fim) })} <Selo conferidaEm={conferidaEm} />
          </>
        }
        lado={<Filtros adversarios={adversarios} />}
      />
      <EnvioParado conferidaEm={conferidaEm} />
      {linhas.length === 0 ? (
        <Vazio titulo={t(I.semNada)} acao={<Botao onClick={limpar}>{t(F.limpar)}</Botao>} />
      ) : (
        <>
          <div className="g-tab-topo">
            <section className="principal total-mapas">
              <h2>{t(I.winrate)}</h2>
              <b className="num">
                <Grande valor={totais.winrate} />
              </b>
              <span>
                {totais.total === 1 ? t(I.umScrim) : t(I.scrims, { n: totais.total })}, {t(I.ved, { w: totais.vitorias, d: totais.empates, l: totais.derrotas })}
              </span>
            </section>
            {destaque(t(T.melhorMapa), melhor, 'bom')}
            {destaque(t(T.piorMapa), pior, 'ruim')}
          </div>
          <section className="cartao tabela-caixa">
            <Tabela colunas={colunas} linhas={linhas} chave={(m) => m.mapa} rotulo={t(T.titulo)} inicial={{ id: 'wp', sentido: 'descending' }} />
          </section>
          <section className="cartao ranking tab-cel">
            <Seg
              rotulo={t(T.ordenar)}
              valor={lado}
              aoMudar={setLado}
              opcoes={[
                { valor: 'geral', nome: t(I.geral) },
                { valor: 'atk', nome: t(I.ataque) },
                { valor: 'def', nome: t(I.defesa) },
              ]}
            />
            <ol>
              {ranking(contas.mapas, lado).map(({ mapa: m, valor, poucos }) => {
                const linha = linhas.find((l) => l.mapa === m.mapa)!;
                const cor = valor >= 0.5 ? 'bom' : 'ruim';
                const nums: [string, string, string | number][] = [
                  ['', t(T.vitorias), m.vitorias],
                  ['', t(T.empates), m.empates],
                  ['', t(T.derrotas), m.derrotas],
                  ['atk', t(T.ataque), porCento(m.atk.valor, 0, lingua)],
                  ['def', t(T.defesa), porCento(m.def.valor, 0, lingua)],
                  ['', t(T.rounds), linha.rounds],
                  ['', t(T.opk), linha.duelos.geral.opk],
                  ['', t(T.opd), linha.duelos.geral.opd],
                  ['', t(T.parte), porCento(linha.scrimsPct, 0, lingua)],
                ];
                return (
                  <li key={m.mapa} className={poucos ? 'poucos' : undefined}>
                    <details>
                      <summary>
                        <Miniatura mapa={m.mapa} />
                        <span className="rk-nome">
                          <strong>{m.mapa}</strong>
                          <span>{linha.scrims === 1 ? t(I.umScrim) : t(I.scrims, { n: linha.scrims })}</span>
                          {poucos && <em>{t(I.abaixoDoMinimo, { n: MINIMO_DE_ROUNDS_DO_MAPA })}</em>}
                        </span>
                        <span className="rk-meio">
                          <Trilho valor={valor} cor={lado === 'geral' ? cor : lado} />
                        </span>
                        <b className={`rk-pct ${poucos ? 'fraco' : cor}`}>{porCento(valor, 0, lingua)}</b>
                        <IconeChevron />
                      </summary>
                      <dl className="tc-nums">
                        {nums.map(([c, nome, v]) => (
                          <div key={nome} className={c || undefined}>
                            <dt>{nome}</dt>
                            <dd>{v}</dd>
                          </div>
                        ))}
                      </dl>
                      <Link className="link" para={enderecoCom(CAMINHOS.mapas, busca, { mapa: m.mapa })}>
                        {t(T.verMapa, { mapa: m.mapa })}
                        <IconeSeta />
                      </Link>
                    </details>
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={naoContados} />
    </>
  );
}
