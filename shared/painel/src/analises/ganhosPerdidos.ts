/** O que muda nos números de cada um entre os rounds ganhos e os perdidos. */
import type { Dados } from '../tipos.ts';
import { kd, parte } from '../valores.ts';
import { roundsDaAnalise, temKills } from './selecao.ts';
import type { FiltroDeAnalise } from './tipos.ts';

export interface NumerosDeRounds {
  rounds: number;
  kills: number;
  mortes: number;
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
  time: GanhosPerdidos;
  jogadores: (GanhosPerdidos & { jogador: string })[];
}

interface Soma {
  rounds: number;
  kills: number;
  mortes: number;
}

const zero = (): { w: Soma; l: Soma } => ({ w: { rounds: 0, kills: 0, mortes: 0 }, l: { rounds: 0, kills: 0, mortes: 0 } });

function pronto(s: Soma): NumerosDeRounds {
  return { ...s, kd: kd(s.kills, s.mortes), killsPorRound: parte(s.kills, s.rounds), mortesPorRound: parte(s.mortes, s.rounds) };
}

const bloco = (s: { w: Soma; l: Soma }): GanhosPerdidos => ({
  ganhos: pronto(s.w),
  perdidos: pronto(s.l),
  parteDasKillsPerdidas: parte(s.l.kills, s.w.kills + s.l.kills),
});

/** Só rounds com W ou L e com kills preenchidas ("?" conta 0, como na planilha). */
export function painelGanhosPerdidos(dados: Dados, filtro: FiltroDeAnalise = {}): PainelGanhosPerdidos {
  const time = zero();
  const jogadores = dados.jogadores.map(zero);
  for (const i of roundsDaAnalise(dados, filtro)) {
    const r = dados.rounds[i]!;
    if (r.resultado === null || !temKills(r)) continue;
    const lado = r.resultado === 'W' ? 'w' : 'l';
    time[lado].rounds++;
    jogadores.forEach((j, n) => {
      const k = r.kills[n];
      const kills = typeof k === 'number' ? k : 0;
      const mortes = r.mortes[n] ?? 0;
      j[lado].rounds++;
      j[lado].kills += kills;
      j[lado].mortes += mortes;
      time[lado].kills += kills;
      time[lado].mortes += mortes;
    });
  }
  return { time: bloco(time), jogadores: jogadores.map((s, n) => ({ jogador: dados.jogadores[n]?.nome ?? '', ...bloco(s) })) };
}
