/** A conta por jogador que as abas Individual Stats, Bomb Stats e Strats Stats têm em comum. */
import type { Dados, Round } from '../tipos.ts';
import { kd, parte } from '../valores.ts';

/** O que se soma: serve para um jogador e para o time. */
export interface NumerosDoJogador {
  /** Primeiros duelos ganhos (OPK) e perdidos (OPD). */
  opk: number;
  opd: number;
  kills: number;
  mortes: number;
  /** Kills por morte; sem mortes, é o número de kills. */
  kd: number;
  umContraX: number;
  /** Desativações na defesa, plants no ataque; nos dois lados juntos, a soma. */
  objetivos: number;
}

export interface JogadorENumeros extends NumerosDoJogador {
  jogador: string;
  /** Kills por round com kills preenchidas. */
  kpr: number;
  /** Parte dos rounds com kills preenchidas em que saiu vivo, de 0 a 1. */
  srv: number;
  /** Estimativa da planilha: sobrevivência + KPR x 0,4 (x 0,3 se o KPR for 1 ou mais), no máximo 1. Não é o KOST do jogo. */
  kost: number;
  /** OPK Round Conversion: dos rounds com o OPK dele, a parte que o time ganhou. */
  opkConversao: number;
}

type Soma = Omit<NumerosDoJogador, 'kd'> & { opkGanho: number };
const zero = (): Soma => ({ opk: 0, opd: 0, opkGanho: 0, kills: 0, mortes: 0, umContraX: 0, objetivos: 0 });

/** Contagem de um grupo de rounds (um bomb, uma strat, um mapa...). */
export class Contagem {
  rounds = 0;
  /** Os que têm alguma célula de kills escrita (até "?") ou alguém morto: é por eles que KPR, SRV e KOST são divididos. */
  comKills = 0;
  w = 0;
  l = 0;
  private readonly porJogador: Soma[];

  constructor(quantos: number) {
    this.porJogador = Array.from({ length: quantos }, zero);
  }

  somar(r: Round): void {
    this.rounds++;
    if (r.kills.some((k) => k !== null) || r.mortes.some((d) => d === 1)) this.comKills++;
    if (r.resultado === 'W') this.w++;
    else if (r.resultado === 'L') this.l++;
    this.porJogador.forEach((j, n) => {
      const k = r.kills[n];
      if (typeof k === 'number') j.kills += k;
      j.mortes += r.mortes[n] ?? 0;
      j.objetivos += r.objetivos[n] ?? 0;
      j.umContraX += r.umContraX[n] ?? 0;
      if (r.duelista !== n) return;
      if (r.duelo === 'OPK') {
        j.opk++;
        if (r.resultado === 'W') j.opkGanho++;
      } else if (r.duelo === 'OPD') j.opd++;
    });
  }

  jogadores(dados: Dados): JogadorENumeros[] {
    const t = this.comKills;
    return this.porJogador.map(({ opkGanho, ...j }, n) => {
      const kpr = parte(j.kills, t);
      const srv = parte(t - j.mortes, t);
      return {
        jogador: dados.jogadores[n]?.nome ?? '',
        ...j,
        kd: kd(j.kills, j.mortes),
        kpr,
        srv,
        kost: t === 0 ? 0 : Math.min(1, srv + (kpr * (kpr < 1 ? 4 : 3)) / 10),
        opkConversao: parte(opkGanho, j.opk),
      };
    });
  }

  geral(): NumerosDoJogador {
    const { opkGanho: _, ...g } = zero();
    for (const j of this.porJogador) for (const campo of Object.keys(g) as (keyof typeof g)[]) g[campo] += j[campo];
    return { ...g, kd: kd(g.kills, g.mortes) };
  }
}
