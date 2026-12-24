/** Os jogadores lado a lado (a tela "comparado ao time") e a média do time, com os números da aba Individual Stats. */
import type { GrupoIndividual, LinhaIndividual } from '../paineis/individualStats.ts';
import { kd } from '../valores.ts';

export type Medida = 'kd' | 'kpr' | 'srv' | 'kost' | 'duelos';
export const MEDIDAS: readonly Medida[] = ['kd', 'kpr', 'srv', 'kost', 'duelos'];

export interface JogadorComparado {
  jogador: string;
  /** O número de verdade; null = não há (sem rounds, ou sem primeiro duelo). */
  valores: Record<Medida, number | null>;
  /** De 0 a 1, em que 1 é o maior do time naquela medida; null quando não dá para comparar. */
  escala: Record<Medida, number | null>;
}

function valoresDe(l: LinhaIndividual, roundsComKills: number): Record<Medida, number | null> {
  const duelos = l.opk + l.opd;
  return {
    kd: roundsComKills ? l.kd : null,
    kpr: roundsComKills ? l.kpr : null,
    srv: roundsComKills ? l.srv : null,
    kost: roundsComKills ? l.kost : null,
    duelos: duelos ? l.opk / duelos : null,
  };
}

/** Uma linha por jogador, na ordem das colunas. */
export function compararJogadores(grupo: GrupoIndividual): JogadorComparado[] {
  const linhas = grupo.jogadores.map((l) => ({ jogador: l.jogador, valores: valoresDe(l, grupo.roundsComKills) }));
  const maior = (m: Medida): number => Math.max(0, ...linhas.map((l) => l.valores[m] ?? 0));
  const maiores = Object.fromEntries(MEDIDAS.map((m) => [m, maior(m)])) as Record<Medida, number>;
  return linhas.map((l) => ({
    ...l,
    escala: Object.fromEntries(
      MEDIDAS.map((m) => {
        const v = l.valores[m];
        return [m, v === null || !maiores[m] ? null : v / maiores[m]];
      }),
    ) as Record<Medida, number | null>,
  }));
}

/** K/D do time inteiro no grupo (kills de todos / mortes de todos); null = sem kills preenchidas. */
export function kdDoTime(grupo: GrupoIndividual): number | null {
  if (!grupo.roundsComKills) return null;
  return kd(
    grupo.jogadores.reduce((s, l) => s + l.kills, 0),
    grupo.jogadores.reduce((s, l) => s + l.mortes, 0),
  );
}
