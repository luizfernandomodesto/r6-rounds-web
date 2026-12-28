/** Desempenho no tempo: o Rating em cada mapa jogado, do time (a média dos jogadores) ou de um jogador. */
import { Contagem } from '../paineis/jogadores.ts';
import { ratingDoTime } from '../rating.ts';
import type { Dados, Dia } from '../tipos.ts';
import { jogosDeMapa, posicaoDoJogador, roundsDaAnalise, temKills } from './selecao.ts';
import type { FiltroDeAnalise } from './tipos.ts';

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
