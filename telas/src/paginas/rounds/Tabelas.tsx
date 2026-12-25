/**
 * A tabela completa, para o analista e a comissão: o Round Tracker como a planilha mostra, e a Round Data e a Kill
 * Timings cruas, com os mesmos filtros da lista. Linhas mais novas primeiro.
 */
import { type ReactNode, useMemo } from 'react';
import { linkSeguro } from '../../../../shared/colunas';
import type { TabelaCrua } from '../../../../shared/contrato';
import { eventosPorRound } from '../../../../shared/painel/src/analises/index.ts';
import { bombCurto, type FiltroBase, formatarDia, painelRoundTracker, stratsDisponiveis } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import type { FiltroExtra } from '../../componentes/Filtros';
import { IconeVolta } from '../../componentes/Icones';
import { Seg } from '../../componentes/Seg';
import { CAMINHOS } from '../../nucleo/destinos';
import { paraAsContas, semEscolhaDeTime, temFiltro } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { Link, navegar, useEndereco } from '../../nucleo/rota';
import { useFiltroDaPagina, useFiltrosComuns } from '../../nucleo/useFiltros';
import { usePool } from '../../nucleo/usePool';
import { useVisao } from '../../nucleo/visao';
import { filtros as F } from '../../textos/filtros';
import { rounds as T } from '../../textos/rounds';
import { EnvioParado, Rodape } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { BarraDeFiltros, useFiltrosDeRounds } from './Comum';
import { comResultado, roundsDosFiltros } from './contas';
import { SEM, Ver } from './Linhas';
import { useLinhasDaLista } from './memoria';

const ABAS = ['tracker', 'rounds', 'eventos'] as const;
type Aba = (typeof ABAS)[number];
const NOME_DA_ABA = { tracker: T.abaRoundTracker, rounds: T.abaRoundData, eventos: T.abaKillTimings } as const;
/** Tabela larga e comprida: menos linhas por vez que as listas. */
const VEZES = 2;

export function Tabelas({ dados, tabelas, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { busca } = useEndereco();
  const { filtros } = useFiltrosComuns();
  const { valores, extras, scrim } = useFiltrosDeRounds(dados);
  const [abaPedida, mudarAba] = useFiltroDaPagina('aba');
  const { escolhidos: mapasEscolhidos } = usePool();
  const [strat, mudarStrat] = useFiltroDaPagina('strat');
  const { ve } = useVisao();
  const primeira = ABAS.find((a) => ve(`tabela.${a}`)) ?? 'tracker';
  const aba: Aba = ABAS.find((a) => a === abaPedida && ve(`tabela.${a}`)) ?? primeira;
  const { linhas, mais } = useLinhasDaLista();
  const { mapa, lado, res, bomb } = valores;

  // "Voltar": os filtros valem nas duas telas
  const volta = new URLSearchParams(busca);
  volta.delete('aba');
  volta.delete('strat');

  const comStrat: FiltroExtra[] =
    aba === 'tracker'
      ? [
          ...extras,
          {
            id: 'strat',
            rotulo: t(T.strat),
            valor: strat,
            opcoes: [{ valor: '', nome: t(T.todasAsStrats) }, ...stratsDisponiveis(dados, { mapa, lado, bomb }).map((s) => ({ valor: s, nome: s }))],
            aoMudar: mudarStrat,
          },
        ]
      : extras;

  const escolhidos = useMemo(
    () => comResultado(dados, roundsDosFiltros(dados, filtros, { mapa, lado, bomb }, scrim?.rounds ?? null), res),
    [dados, filtros, mapa, lado, res, bomb, scrim],
  );
  // os mapas não contam: os dados e as abas já chegam só com os escolhidos
  const semFiltro = !lado && !res && !bomb && !scrim && !temFiltro({ ...filtros, foraDoPool: false });

  const tracker = useMemo(() => {
    if (aba !== 'tracker') return [];
    // o Round Tracker da planilha não tem filtro de tier
    const base: FiltroBase = { ...paraAsContas(filtros) };
    delete base.tiers;
    let todas = painelRoundTracker(dados, { ...base, mapa, lado, bomb, strat }).rounds;
    if (scrim) {
      const linhas = new Set([...scrim.rounds].map((i) => dados.rounds[i]!.linha));
      todas = todas.filter((r) => linhas.has(r.linha));
    }
    return res ? todas.filter((r) => r.wl === res) : todas;
  }, [aba, dados, filtros, mapa, lado, bomb, strat, res, scrim]);

  const cruas = useMemo(() => {
    if (aba === 'tracker') return null;
    const tabela = aba === 'rounds' ? tabelas.rounds : tabelas.eventos;
    if (semFiltro) return lerCrua(tabela);
    const numeros =
      aba === 'rounds'
        ? escolhidos.map((i) => dados.rounds[i]!.linha)
        : (() => {
            const porRound = eventosPorRound(dados);
            return escolhidos.flatMap((i) => (porRound[i] ?? []).map((n) => dados.eventos[n]!.linha));
          })();
    return lerCrua(tabela, new Set(numeros));
  }, [aba, tabelas, dados, escolhidos, semFiltro]);

  const total = aba === 'tracker' ? tracker.length : (cruas?.linhas.length ?? 0);
  const quantas = linhas * VEZES;
  const abas = ABAS.filter((a) => ve(`tabela.${a}`));

  return (
    <>
      <Cabeca
        antes={
          <Link some className="link voltar" para={`${CAMINHOS.rounds}${volta.size ? `?${volta.toString()}` : ''}`}>
            <IconeVolta />
            {t(T.titulo)}
          </Link>
        }
        titulo={t(T.tabelaCompleta)}
        sub={t(T.maisNovasPrimeiro)}
        lado={
          abas.length > 1 && (
            <Seg rotulo={t(T.abas)} classe="troca" opcoes={abas.map((a) => ({ valor: a, nome: t(NOME_DA_ABA[a]) }))} valor={aba} aoMudar={(a) => mudarAba(a === primeira ? '' : a)} />
          )
        }
      />
      <EnvioParado conferidaEm={conferidaEm} />
      <BarraDeFiltros tela={t(T.tabelaCompleta)} dados={dados} extras={comStrat} />
      {aba === 'tracker' && !semEscolhaDeTime(filtros) && !filtros.porAdversario && <p className="nota um-aviso">{t(T.semTier)}</p>}
      <section className="cartao completa">
        {total === 0 ? (
          <div className="sem-nada">
            <p>{t(T.semLinhas)}</p>
            {(!semFiltro || mapasEscolhidos.length > 0) && <Botao onClick={() => navegar(CAMINHOS.tabelaDeRounds + (abaPedida ? `?aba=${abaPedida}` : ''), { trocar: true })}>{t(F.limpar)}</Botao>}
          </div>
        ) : aba === 'tracker' ? (
          <Grade
            titulos={[t(T.data), t(T.adversario), t(T.round), t(T.mapa), t(T.lado), t(T.bomb), t(T.strat), t(T.resultado), t(T.link)]}
            linhas={tracker.slice(0, quantas).map((r) => ({
              chave: r.linha,
              celulas: [
                formatarDia(r.dia),
                r.adversario,
                r.numero ?? SEM,
                r.mapa,
                r.lado ? r.lado.toUpperCase() : SEM,
                bombCurto(r.bomb),
                r.strat,
                r.situacao === 'normal' ? r.wl : r.wl || r.situacao,
                <Ver key="v" url={r.url} rotulo={t(T.assistirDeNovo, { mapa: r.mapa, n: r.numero ?? '?', dia: formatarDia(r.dia) })} />,
              ],
            }))}
          />
        ) : (
          <Grade titulos={cruas!.titulos} linhas={cruas!.linhas.slice(0, quantas).map((l) => ({ chave: l.linha, celulas: l.celulas.map(celulaCrua) }))} />
        )}
        {total > 0 && (
          <div className="pe-lista">
            <span>{t(T.linhas, { a: Math.min(quantas, total), b: total })}</span>
            {total > quantas && <Botao onClick={mais}>{t(T.mostrarMais)}</Botao>}
          </div>
        )}
      </section>
      <Rodape semSelo conferidaEm={conferidaEm} avisos={dados.avisos} />
    </>
  );
}

/** Os links viram "Assistir"; o resto aparece como está na planilha. */
function celulaCrua(valor: string): ReactNode {
  if (!/^https?:\/\//.test(valor)) return valor;
  const url = linkSeguro(valor);
  return url ? <Ver url={url} rotulo={url} /> : valor;
}

/** A aba crua: títulos e linhas com o número delas na planilha, sem as colunas e as linhas vazias. Mais novas primeiro. */
function lerCrua(tabela: TabelaCrua, escolhidas?: ReadonlySet<number>) {
  const [titulos = [], ...resto] = tabela.linhas;
  const usadas = titulos.map((titulo, c) => titulo.trim() !== '' || resto.some((l) => (l[c] ?? '').trim() !== ''));
  const colunas = usadas.flatMap((u, c) => (u ? [c] : []));
  const linhas: { linha: number; celulas: string[] }[] = [];
  for (let k = resto.length - 1; k >= 0; k--) {
    const linha = tabela.primeiraLinha + 1 + k;
    const l = resto[k]!;
    if ((escolhidas && !escolhidas.has(linha)) || !l.some((v) => v.trim() !== '')) continue;
    linhas.push({ linha, celulas: colunas.map((c) => l[c] ?? '') });
  }
  return { titulos: colunas.map((c) => titulos[c]!.replace(/\s+/g, ' ').trim()), linhas };
}

/** Uma tabela larga que rola de lado dentro do cartão. */
function Grade({ titulos, linhas }: { titulos: readonly string[]; linhas: readonly { chave: number; celulas: readonly ReactNode[] }[] }) {
  return (
    <div className="rolagem crua" tabIndex={0}>
      <table>
        <thead>
          <tr>
            {titulos.map((titulo, i) => (
              <th key={i} scope="col">
                {titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.chave}>
              {l.celulas.map((c, i) => (
                <td key={i}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
