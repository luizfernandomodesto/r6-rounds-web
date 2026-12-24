/** Desempenho no tempo: o K/D em cada mapa jogado, do time ou de um jogador. */
import type { Dados, Dia } from '../tipos.ts';
import { kd } from '../valores.ts';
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
  /** Os rounds contados (posições em `dados.rounds`): tocar no mapa mostra os duelos deles. */
  posicoes: number[];
}

export interface Trecho {
  mapas: number;
  kills: number;
  mortes: number;
  /** null = nenhum mapa. */
  kd: number | null;
}

export interface Desempenho {
  /** null = o time. */
  jogador: string | null;
  /** Do mais antigo para o mais novo; só mapas com pelo menos um round com kills. */
  jogos: DesempenhoNoJogo[];
  total: Trecho;
  ultimos: Trecho;
  anteriores: Trecho;
  /** K/D dos últimos / K/D dos anteriores - 1; null = não há 5 mapas de cada lado. */
  tendencia: number | null;
  /** Só entre os mapas com o mínimo de rounds. */
  melhor: DesempenhoNoJogo | null;
  pior: DesempenhoNoJogo | null;
}

function trecho(jogos: readonly DesempenhoNoJogo[]): Trecho {
  const kills = jogos.reduce((s, j) => s + j.kills, 0);
  const mortes = jogos.reduce((s, j) => s + j.mortes, 0);
  return { mapas: jogos.length, kills, mortes, kd: jogos.length === 0 ? null : kd(kills, mortes) };
}

export function desempenhoPorJogo(dados: Dados, filtro: FiltroDeAnalise = {}, jogador?: string): Desempenho {
  const p = posicaoDoJogador(dados, jogador);
  const noFiltro = new Set(roundsDaAnalise(dados, filtro));
  const jogos: DesempenhoNoJogo[] = [];
  for (const jogo of p === -1 ? [] : jogosDeMapa(dados)) {
    const d: DesempenhoNoJogo = { dia: jogo.dia, adversario: jogo.adversario, mapa: jogo.mapa, rounds: 0, w: 0, l: 0, kills: 0, mortes: 0, kd: 0, posicoes: [] };
    for (const i of jogo.rounds) {
      const r = dados.rounds[i]!;
      if (!noFiltro.has(i) || !temKills(r) || r.kills.includes('?')) continue;
      d.rounds++;
      d.posicoes.push(i);
      if (r.resultado === 'W') d.w++;
      else if (r.resultado === 'L') d.l++;
      r.kills.forEach((k, n) => {
        if (p !== null && n !== p) return;
        d.kills += typeof k === 'number' ? k : 0;
        d.mortes += r.mortes[n] ?? 0;
      });
    }
    if (d.rounds === 0) continue;
    d.kd = kd(d.kills, d.mortes);
    jogos.push(d);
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
    total: trecho(jogos),
    ultimos,
    anteriores,
    // com menos de 5 mapas para comparar, a porcentagem engana: não aparece
    tendencia: anteriores.mapas < MAPAS_DA_TENDENCIA || !anteriores.kd || ultimos.kd === null ? null : ultimos.kd / anteriores.kd - 1,
    melhor: extremo((a, b) => a.kd > b.kd),
    pior: extremo((a, b) => a.kd < b.kd),
  };
}
