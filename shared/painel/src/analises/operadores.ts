/** Operadores usados no ataque e na defesa (colunas "OP" da aba dos rounds), do time ou de um jogador. */
import { rating, semRounds, somarNoRating, type SomaDoRating } from '../rating.ts';
import type { Dados, Lado } from '../tipos.ts';
import { kd, parte } from '../valores.ts';
import { operadorNoRound } from './duelos.ts';
import { posicaoDoJogador, roundsDaAnalise, temKills } from './selecao.ts';
import type { FiltroDeAnalise } from './tipos.ts';
import { mortesTrocadas } from './trocas.ts';

export interface LinhaDeOperador {
  /** A sigla, como na planilha. */
  operador: string;
  rounds: number;
  w: number;
  l: number;
  /** w / (w + l), de 0 a 1. */
  winrate: number;
  /** Rating, kills, mortes e K/D de quem estava com ele, nos rounds com kills preenchidas; sem nenhum desses, o Rating é null. */
  rating: number | null;
  kills: number;
  mortes: number;
  kd: number;
  opk: number;
  opd: number;
}

export interface OperadoresDoLado {
  /** Rounds do filtro daquele lado. */
  rounds: number;
  /** Desses, os que têm algum operador preenchido: é deles que a tabela sai. */
  comOperador: number;
  linhas: LinhaDeOperador[];
}

export type PainelOperadores = Record<Lado, OperadoresDoLado>;

type Conta = Omit<LinhaDeOperador, 'rating' | 'winrate' | 'kd'> & { soma: SomaDoRating };

export function painelOperadores(dados: Dados, filtro: FiltroDeAnalise = {}, jogador?: string): PainelOperadores {
  const p = posicaoDoJogador(dados, jogador);
  const novo = (): { rounds: number; comOperador: number; linhas: Map<string, Conta> } => ({ rounds: 0, comOperador: 0, linhas: new Map() });
  const lados = { atk: novo(), def: novo() };
  const trocadas = mortesTrocadas(dados);
  const quem = p === null ? dados.jogadores.map((_, n) => n) : [p];
  for (const i of roundsDaAnalise(dados, filtro)) {
    const r = dados.rounds[i]!;
    if (r.lado === null) continue;
    const lado = lados[r.lado];
    lado.rounds++;
    const contados = new Set<string>();
    const preenchido = temKills(r);
    for (const n of quem) {
      const operador = operadorNoRound(dados, i, n);
      if (operador === null) continue;
      let l = lado.linhas.get(operador);
      if (!l) lado.linhas.set(operador, (l = { operador, rounds: 0, w: 0, l: 0, kills: 0, mortes: 0, opk: 0, opd: 0, soma: semRounds() }));
      if (!contados.has(operador)) {
        contados.add(operador);
        l.rounds++;
        if (r.resultado === 'W') l.w++;
        else if (r.resultado === 'L') l.l++;
      }
      if (preenchido) {
        const k = r.kills[n];
        l.kills += typeof k === 'number' ? k : 0;
        l.mortes += r.mortes[n] ?? 0;
        somarNoRating(l.soma, r, n, trocadas.get(r)?.porJogador[n] ?? 0);
      }
      if (r.duelista === n) {
        if (r.duelo === 'OPK') l.opk++;
        else if (r.duelo === 'OPD') l.opd++;
      }
    }
    if (contados.size > 0) lado.comOperador++;
  }
  const pronto = (x: ReturnType<typeof novo>): OperadoresDoLado => ({
    rounds: x.rounds,
    comOperador: x.comOperador,
    linhas: [...x.linhas.values()]
      .map(({ soma, ...l }) => ({ ...l, winrate: parte(l.w, l.w + l.l), rating: soma.rounds ? rating(soma) : null, kd: kd(l.kills, l.mortes) }))
      .sort((a, b) => b.rounds - a.rounds || a.operador.localeCompare(b.operador)),
  });
  return { atk: pronto(lados.atk), def: pronto(lados.def) };
}

/** O operador com mais rounds de um lado; null = a planilha não tem. */
export function operadorMaisUsado(painel: PainelOperadores, lado: Lado): { operador: string; rounds: number } | null {
  const primeiro = painel[lado].linhas[0];
  return primeiro ? { operador: primeiro.operador, rounds: primeiro.rounds } : null;
}
