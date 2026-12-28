/** A conta por jogador que as abas Individual Stats, Bomb Stats e Strats Stats têm em comum. */
import { temKills } from '../analises/selecao.ts';
import { mortesTrocadas, type MortesTrocadas } from '../analises/trocas.ts';
import { rating, semRounds, somarNoRating, type SomaDoRating } from '../rating.ts';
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
  /** Ver rating.ts. Os primeiros duelos, 1vX e plants dele são só os dos rounds com kills preenchidas. */
  rating: number;
  /** Kills por round com kills preenchidas. */
  kpr: number;
  /** Parte dos rounds com kills preenchidas em que saiu vivo, de 0 a 1. */
  srv: number;
  /**
   * KOST: a parte dos rounds em que ele matou, fez o objetivo, saiu vivo ou teve a morte trocada, contada round a round.
   * Não é o da aba Individual Stats, que é uma estimativa com sobrevivência e KPR.
   */
  kost: number;
  /** Mortes dele que um companheiro trocou (analises/trocas.ts), até nos rounds em que já tinha matado. */
  trocas: number;
  /** As mortes dele em que dá para saber se houve troca (há o nome e a hora): é delas que sai a porcentagem de trocadas. */
  mortesSabidas: number;
  /** OPK Round Conversion: dos rounds com o OPK dele, a parte que o time ganhou. */
  opkConversao: number;
}

type Soma = Omit<NumerosDoJogador, 'kd'>;
const zero = (): Soma => ({ opk: 0, opd: 0, kills: 0, mortes: 0, umContraX: 0, objetivos: 0 });

interface Conta {
  numeros: Soma;
  opkGanho: number;
  trocas: number;
  mortesSabidas: number;
  rating: SomaDoRating;
}

/** Contagem de um grupo de rounds (um bomb, uma strat, um mapa...). */
export class Contagem {
  rounds = 0;
  /** Os que têm alguma célula de kills escrita (até "?") ou alguém morto: é por eles que KPR, SRV, KOST e Rating são divididos. */
  comKills = 0;
  /** Desses, os que têm o nome dos adversários e a hora para saber todas as mortes trocadas. */
  comTrocas = 0;
  w = 0;
  l = 0;
  private readonly dados: Dados;
  private readonly porJogador: Conta[];
  private readonly trocadas: ReadonlyMap<Round, MortesTrocadas>;

  constructor(dados: Dados) {
    this.dados = dados;
    this.porJogador = dados.jogadores.map(() => ({ numeros: zero(), opkGanho: 0, trocas: 0, mortesSabidas: 0, rating: semRounds() }));
    this.trocadas = mortesTrocadas(dados);
  }

  somar(r: Round): void {
    this.rounds++;
    const comKills = temKills(r);
    const trocadas = this.trocadas.get(r);
    if (comKills) this.comKills++;
    if (trocadas?.completo) this.comTrocas++;
    if (r.resultado === 'W') this.w++;
    else if (r.resultado === 'L') this.l++;
    this.porJogador.forEach((conta, n) => {
      const j = conta.numeros;
      const k = r.kills[n];
      if (typeof k === 'number') j.kills += k;
      j.mortes += r.mortes[n] ?? 0;
      j.objetivos += r.objetivos[n] ?? 0;
      j.umContraX += r.umContraX[n] ?? 0;
      if (comKills) {
        const t = trocadas?.porJogador[n] ?? 0;
        conta.trocas += t;
        conta.mortesSabidas += trocadas?.sabidas[n] ?? 0;
        somarNoRating(conta.rating, r, n, t);
      }
      if (r.duelista !== n) return;
      if (r.duelo === 'OPK') {
        j.opk++;
        if (r.resultado === 'W') conta.opkGanho++;
      } else if (r.duelo === 'OPD') j.opd++;
    });
  }

  jogadores(): JogadorENumeros[] {
    const t = this.comKills;
    return this.porJogador.map(({ numeros: j, opkGanho, trocas, mortesSabidas, rating: r }, n) => ({
      jogador: this.dados.jogadores[n]?.nome ?? '',
      ...j,
      rating: rating(r),
      kd: kd(j.kills, j.mortes),
      kpr: parte(j.kills, t),
      srv: parte(t - j.mortes, t),
      kost: parte(r.kost, t),
      trocas,
      mortesSabidas,
      opkConversao: parte(opkGanho, j.opk),
    }));
  }

  geral(): NumerosDoJogador {
    const g = zero();
    for (const { numeros: j } of this.porJogador) for (const campo of Object.keys(g) as (keyof Soma)[]) g[campo] += j[campo];
    return { ...g, kd: kd(g.kills, g.mortes) };
  }
}
