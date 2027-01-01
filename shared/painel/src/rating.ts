/**
 * O Rating de um jogador: um número só para o desempenho, em que 1,00 é a média do competitivo. A conta e os pesos são os que o
 * analista passou (uma regressão sobre o Rating de um site de estatísticas, com erro médio perto de 0,04).
 *
 * Tudo é por round com kills preenchidas. O primeiro duelo, o 1vX e o plant de um round sem kills não entram aqui: ali não se sabe
 * quem matou nem quem saiu vivo, e somar só esses mudaria a conta.
 */
import type { Round } from './tipos.ts';

const BASE = -0.4118;
const PESOS = { kills: 0.9366, vivos: 1.1667, kost: 0.5909, opk: 0.3211, opd: -0.3029, umContraX: 0.6918, plants: 0.264 } as const;

/** O que o Rating soma. Tudo em quantidade; `rounds` é o que divide. */
export interface SomaDoRating extends Record<keyof typeof PESOS, number> {
  rounds: number;
}

export const semRounds = (): SomaDoRating => ({ rounds: 0, kills: 0, vivos: 0, kost: 0, opk: 0, opd: 0, umContraX: 0, plants: 0 });

/** Um round com kills preenchidas, do jogador na posição `n`. `trocadas`: quantas mortes dele no round foram trocadas (trocas.ts). */
export function somarNoRating(s: SomaDoRating, r: Round, n: number, trocadas: number): void {
  const k = r.kills[n];
  const kills = typeof k === 'number' ? k : 0;
  const vivo = !r.mortes[n];
  const objetivo = (r.objetivos[n] ?? 0) > 0;
  s.rounds++;
  s.kills += kills;
  if (vivo) s.vivos++;
  // KOST: matou, fez o objetivo, saiu vivo ou teve a morte trocada. O round vale 1 ou 0, nunca mais.
  if (kills > 0 || objetivo || vivo || trocadas > 0) s.kost++;
  if (r.duelista === n && r.duelo === 'OPK') s.opk++;
  if (r.duelista === n && r.duelo === 'OPD') s.opd++;
  s.umContraX += r.umContraX[n] ?? 0;
  // na defesa o objetivo é desativar, que só entra pelo KOST
  if (objetivo && r.lado === 'atk') s.plants++;
}

/** Nunca abaixo de 0; sem nenhum round, 0. */
export function rating(s: SomaDoRating): number {
  if (s.rounds === 0) return 0;
  const soma = (Object.keys(PESOS) as (keyof typeof PESOS)[]).reduce((t, x) => t + PESOS[x] * (s[x] / s.rounds), BASE);
  return Math.max(0, soma);
}

/** O do time: a média dos jogadores. */
export function ratingDoTime(jogadores: readonly { rating: number }[]): number {
  return jogadores.length === 0 ? 0 : jogadores.reduce((s, j) => s + j.rating, 0) / jogadores.length;
}
