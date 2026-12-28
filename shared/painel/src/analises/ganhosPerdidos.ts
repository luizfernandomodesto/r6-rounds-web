/** O que muda nos números de cada um entre os rounds ganhos e os perdidos. */
import type { Dados } from '../tipos.ts';
import { Contagem } from '../paineis/jogadores.ts';
import { parte } from '../valores.ts';
import { roundsDaAnalise, temKills } from './selecao.ts';
import type { FiltroDeAnalise } from './tipos.ts';

export interface NumerosDeRounds {
  rounds: number;
  kills: number;
  mortes: number;
  rating: number;
  kd: number;
  killsPorRound: number;
  mortesPorRound: number;
}

export interface GanhosPerdidos {
  ganhos: NumerosDeRounds;
  perdidos: NumerosDeRounds;
  /** Das kills, quantas foram em rounds perdidos, de 0 a 1. */
  parteDasKillsPerdidas: number;
}

export interface PainelGanhosPerdidos {
  jogadores: (GanhosPerdidos & { jogador: string })[];
}

/** Só rounds com W ou L e com kills preenchidas ("?" conta 0, como na planilha). */
export function painelGanhosPerdidos(dados: Dados, filtro: FiltroDeAnalise = {}): PainelGanhosPerdidos {
  const contas = { ganhos: new Contagem(dados), perdidos: new Contagem(dados) };
  for (const i of roundsDaAnalise(dados, filtro)) {
    const r = dados.rounds[i]!;
    if (r.resultado === null || !temKills(r)) continue;
    contas[r.resultado === 'W' ? 'ganhos' : 'perdidos'].somar(r);
  }
  const numeros = (conta: Contagem): NumerosDeRounds[] =>
    conta.jogadores().map(({ kills, mortes, rating, kd, kpr }) => ({
      rounds: conta.rounds,
      kills,
      mortes,
      rating,
      kd,
      killsPorRound: kpr,
      mortesPorRound: parte(mortes, conta.rounds),
    }));
  const ganhos = numeros(contas.ganhos);
  const perdidos = numeros(contas.perdidos);
  return {
    jogadores: dados.jogadores.map(({ nome }, n) => ({
      jogador: nome,
      ganhos: ganhos[n]!,
      perdidos: perdidos[n]!,
      parteDasKillsPerdidas: parte(perdidos[n]!.kills, ganhos[n]!.kills + perdidos[n]!.kills),
    })),
  };
}
