/** Os jogadores lado a lado (a tela "comparado ao time") e a média do time, com os números da aba Individual Stats. */
import type { GrupoIndividual, LinhaIndividual } from '../paineis/individualStats.ts';
import { conversaoDeOpk, kd } from '../valores.ts';

export type Medida = 'rating' | 'kpr' | 'srv' | 'kost' | 'duelos';
export const MEDIDAS: readonly Medida[] = ['rating', 'kpr', 'srv', 'kost', 'duelos'];

export interface JogadorComparado {
  jogador: string;
  /** O número de verdade; null = não há (sem rounds, ou sem primeiro duelo). */
  valores: Record<Medida, number | null>;
  /** De 0 a 1, em que 1 é o maior do time naquela medida; null quando não dá para comparar. */
  escala: Record<Medida, number | null>;
}

function valoresDe(l: LinhaIndividual, roundsComKills: number): Record<Medida, number | null> {
  return {
    rating: roundsComKills ? l.rating : null,
    kpr: roundsComKills ? l.kpr : null,
    srv: roundsComKills ? l.srv : null,
    kost: roundsComKills ? l.kost : null,
    duelos: conversaoDeOpk(l),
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

/** OPK Conversion do time inteiro no grupo (os OPK de todos / os primeiros duelos de todos); null = nenhum duelo. */
export function conversaoDeOpkDoTime(jogadores: readonly { opk: number; opd: number }[]): number | null {
  return conversaoDeOpk({ opk: jogadores.reduce((s, l) => s + l.opk, 0), opd: jogadores.reduce((s, l) => s + l.opd, 0) });
}

/** K/D do time inteiro no grupo (kills de todos / mortes de todos); null = sem kills preenchidas. */
export function kdDoTime(grupo: GrupoIndividual): number | null {
  if (!grupo.roundsComKills) return null;
  return kd(
    grupo.jogadores.reduce((s, l) => s + l.kills, 0),
    grupo.jogadores.reduce((s, l) => s + l.mortes, 0),
  );
}
