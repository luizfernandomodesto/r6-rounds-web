/** A conta por jogador que as abas Bomb Stats e Strats Stats têm em comum. */
import type { Dados, Round } from '../tipos.ts';
import { kd } from '../valores.ts';

export interface NumerosDoJogador {
  /** Primeiros duelos ganhos (OPK) e perdidos (OPD). */
  opk: number;
  opd: number;
  kills: number;
  mortes: number;
  /** Kills por morte; sem mortes, é o número de kills. */
  kd: number;
  /** Desativações na defesa, plants no ataque. */
  objetivos: number;
}

export interface JogadorENumeros extends NumerosDoJogador {
  jogador: string;
}

/** Contagem de um grupo de rounds (um bomb, uma strat...). */
export class Contagem {
  rounds = 0;
  w = 0;
  l = 0;
  private readonly porJogador: NumerosDoJogador[];

  constructor(quantos: number) {
    this.porJogador = Array.from({ length: quantos }, () => ({ opk: 0, opd: 0, kills: 0, mortes: 0, kd: 0, objetivos: 0 }));
  }

  somar(r: Round): void {
    this.rounds++;
    if (r.resultado === 'W') this.w++;
    else if (r.resultado === 'L') this.l++;
    this.porJogador.forEach((j, n) => {
      const k = r.kills[n];
      if (typeof k === 'number') j.kills += k;
      j.mortes += r.mortes[n] ?? 0;
      j.objetivos += r.objetivos[n] ?? 0;
      if (r.duelista === n) {
        if (r.duelo === 'OPK') j.opk++;
        else if (r.duelo === 'OPD') j.opd++;
      }
    });
  }

  jogadores(dados: Dados): JogadorENumeros[] {
    return this.porJogador.map((j, n) => ({ jogador: dados.jogadores[n]?.nome ?? '', ...j, kd: kd(j.kills, j.mortes) }));
  }

  geral(): NumerosDoJogador {
    const g: NumerosDoJogador = { opk: 0, opd: 0, kills: 0, mortes: 0, kd: 0, objetivos: 0 };
    for (const j of this.porJogador) {
      g.opk += j.opk;
      g.opd += j.opd;
      g.kills += j.kills;
      g.mortes += j.mortes;
      g.objetivos += j.objetivos;
    }
    g.kd = kd(g.kills, g.mortes);
    return g;
  }
}
