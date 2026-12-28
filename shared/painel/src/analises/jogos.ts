/** Desempenho no tempo: o Rating em cada mapa jogado, do time (a média dos jogadores) ou de um jogador, e o de um jogador em cada dia, semana ou 4 semanas. */
import { Contagem } from '../paineis/jogadores.ts';
import { ratingDoTime } from '../rating.ts';
import type { Dados, Dia } from '../tipos.ts';
import { comecoDoBloco } from '../valores.ts';
import { somarResultado } from './aberturas.ts';
import { jogosDeMapa, posicaoDoJogador, roundsDaAnalise, temKills } from './selecao.ts';
import type { FiltroDeAnalise, GanhosEPerdas } from './tipos.ts';

/** Para ser o melhor ou o pior mapa jogado, tem que ter pelo menos estes rounds. */
export const MINIMO_DE_ROUNDS_DO_JOGO = 6;
/** Quantos mapas entram em "últimos" e em "anteriores". */
export const MAPAS_DA_TENDENCIA = 5;

export interface DesempenhoNoJogo {
  dia: Dia | null;
  adversario: string;
  mapa: string;
  /** Rounds do filtro com kills preenchidas (sem "?"). */
  rounds: number;
  w: number;
  l: number;
  kills: number;
  mortes: number;
  kd: number;
  rating: number;
  /** Os rounds contados (posições em `dados.rounds`): tocar no mapa mostra os duelos deles. */
  posicoes: number[];
}

export interface Trecho {
  mapas: number;
  /** O dos rounds de todos eles juntos, e não a média dos mapas; null = nenhum mapa. */
  rating: number | null;
}

export interface Desempenho {
  /** null = o time. */
  jogador: string | null;
  /** Do mais antigo para o mais novo; só mapas com pelo menos um round com kills. */
  jogos: DesempenhoNoJogo[];
  ultimos: Trecho;
  anteriores: Trecho;
  /** Rating dos últimos / Rating dos anteriores - 1; null = não há 5 mapas de cada lado. */
  tendencia: number | null;
  /** Só entre os mapas com o mínimo de rounds. */
  melhor: DesempenhoNoJogo | null;
  pior: DesempenhoNoJogo | null;
}

export function desempenhoPorJogo(dados: Dados, filtro: FiltroDeAnalise = {}, jogador?: string): Desempenho {
  const p = posicaoDoJogador(dados, jogador);
  /** Os números de um grupo de rounds, do jogador ou do time. */
  const numerosDe = (posicoes: readonly number[]) => {
    const conta = new Contagem(dados);
    for (const i of posicoes) conta.somar(dados.rounds[i]!);
    const todos = conta.jogadores();
    const quem = p === null ? conta.geral() : todos[p]!;
    return { rounds: conta.rounds, w: conta.w, l: conta.l, kills: quem.kills, mortes: quem.mortes, kd: quem.kd, rating: p === null ? ratingDoTime(todos) : todos[p]!.rating };
  };
  const trecho = (grupo: readonly DesempenhoNoJogo[]): Trecho => ({
    mapas: grupo.length,
    rating: grupo.length === 0 ? null : numerosDe(grupo.flatMap((j) => j.posicoes)).rating,
  });
  const noFiltro = new Set(roundsDaAnalise(dados, filtro));
  const jogos: DesempenhoNoJogo[] = [];
  for (const jogo of p === -1 ? [] : jogosDeMapa(dados)) {
    const posicoes = jogo.rounds.filter((i) => noFiltro.has(i) && temKills(dados.rounds[i]!) && !dados.rounds[i]!.kills.includes('?'));
    if (posicoes.length === 0) continue;
    jogos.push({ dia: jogo.dia, adversario: jogo.adversario, mapa: jogo.mapa, ...numerosDe(posicoes), posicoes });
  }
  const ultimos = trecho(jogos.slice(-MAPAS_DA_TENDENCIA));
  const anteriores = trecho(jogos.slice(-2 * MAPAS_DA_TENDENCIA, -MAPAS_DA_TENDENCIA));
  const grandes = jogos.filter((j) => j.rounds >= MINIMO_DE_ROUNDS_DO_JOGO);
  const extremo = (melhorQue: (a: DesempenhoNoJogo, b: DesempenhoNoJogo) => boolean): DesempenhoNoJogo | null =>
    // empate: fica o mais novo
    grandes.reduce<DesempenhoNoJogo | null>((m, j) => (!m || !melhorQue(m, j) ? j : m), null);
  return {
    jogador: p === null ? null : (dados.jogadores[p]?.nome ?? null),
    jogos,
    ultimos,
    anteriores,
    // com menos de 5 mapas para comparar, a porcentagem engana: não aparece
    tendencia: anteriores.mapas < MAPAS_DA_TENDENCIA || !anteriores.rating || ultimos.rating === null ? null : ultimos.rating / anteriores.rating - 1,
    melhor: extremo((a, b) => a.rating > b.rating),
    pior: extremo((a, b) => a.rating < b.rating),
  };
}

/** De quantos em quantos dias os rounds se juntam para mostrar uma tendência. */
export const BLOCOS_DE_DIAS = [1, 7, 28] as const;
export type BlocoDeDias = (typeof BLOCOS_DE_DIAS)[number];
/** Mais pontos que isto e, com os poucos rounds de um jogador em cada um, a linha vira um serrote. */
const PONTOS_NA_TENDENCIA = 14;

/** O menor bloco em que o período destes dias cabe em 14 pontos; se não couber em nenhum, o maior. */
export function blocoParaATendencia(dias: readonly Dia[]): BlocoDeDias {
  if (dias.length === 0) return 1;
  const intervalo = dias.reduce((m, d) => Math.max(m, d), -Infinity) - dias.reduce((m, d) => Math.min(m, d), Infinity) + 1;
  return BLOCOS_DE_DIAS.find((b) => intervalo <= b * PONTOS_NA_TENDENCIA) ?? 28;
}

export interface JogadorNoBloco {
  /** O primeiro dia do bloco: o próprio dia, ou uma segunda-feira. */
  dia: Dia;
  /** O Rating dele nesses rounds; null = nenhum round com kills. */
  rating: number | null;
  /** Rounds ganhos e perdidos com o OPK dele, e com o OPD dele. */
  comOpk: GanhosEPerdas;
  comOpd: GanhosEPerdas;
}

/** Um jogador em cada bloco de dias com round, do mais antigo para o mais novo. Round sem data fica de fora. */
export function jogadorNoTempo(dados: Dados, filtro: FiltroDeAnalise, jogador: string, dias: BlocoDeDias): JogadorNoBloco[] {
  const p = posicaoDoJogador(dados, jogador);
  if (p === null || p < 0) return [];
  const blocos = new Map<Dia, { conta: Contagem; comOpk: GanhosEPerdas; comOpd: GanhosEPerdas }>();
  for (const i of roundsDaAnalise(dados, filtro)) {
    const r = dados.rounds[i]!;
    if (r.dia === null) continue;
    const dia = comecoDoBloco(r.dia, dias);
    let b = blocos.get(dia);
    if (!b) blocos.set(dia, (b = { conta: new Contagem(dados), comOpk: { w: 0, l: 0 }, comOpd: { w: 0, l: 0 } }));
    b.conta.somar(r);
    if (r.duelista === p && r.duelo) somarResultado(r.duelo === 'OPK' ? b.comOpk : b.comOpd, r);
  }
  return [...blocos].sort(([a], [b]) => a - b).map(([dia, { conta, ...duelos }]) => ({ dia, rating: conta.comKills ? conta.jogadores()[p]!.rating : null, ...duelos }));
}
