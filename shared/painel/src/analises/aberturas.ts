/**
 * Primeiros duelos, pelas colunas "OPK OR OPD" e "Player" (as mesmas contas da planilha) e, onde há relógio,
 * a hora em que eles acontecem.
 */
import type { Media } from '../paineis/killTimings.ts';
import type { Dados, Round } from '../tipos.ts';
import { parte } from '../valores.ts';
import { lanceDaAbertura } from './duelos.ts';
import { linhaDoTempo } from './linhaDoTempo.ts';
import { eventosPorRound, roundsDaAnalise } from './selecao.ts';
import type { FiltroDeAnalise, GanhosEPerdas } from './tipos.ts';

export interface AberturasDoTime {
  /** Primeiros duelos ganhos e perdidos (colunas "OPK OR OPD"). */
  opk: number;
  opd: number;
  /** Rounds ganhos e perdidos depois de cada um. */
  comOpk: GanhosEPerdas;
  comOpd: GanhosEPerdas;
}

export interface AberturasDoJogador extends AberturasDoTime {
  jogador: string;
  /** Dos primeiros duelos que o time ganhou (ou perdeu), quantos foram dele, de 0 a 1. */
  parteDosOpk: number;
  parteDosOpd: number;
  /** O relógio médio dos primeiros duelos ganhos por ele (antes do plant); null = sem hora. */
  relogioDoOpk: Media;
  relogioDoOpd: Media;
}

export interface PainelAberturas {
  /** Rounds do filtro com o primeiro duelo marcado. */
  rounds: number;
  /** Desses, quantos sem o nome do jogador. */
  semJogador: number;
  /** Todos os rounds do filtro com W ou L, para comparar. */
  geral: GanhosEPerdas;
  time: AberturasDoTime;
  jogadores: AberturasDoJogador[];
}

const zero = (): AberturasDoTime => ({ opk: 0, opd: 0, comOpk: { w: 0, l: 0 }, comOpd: { w: 0, l: 0 } });

export function somarResultado(g: GanhosEPerdas, r: Round): void {
  if (r.resultado === 'W') g.w++;
  else if (r.resultado === 'L') g.l++;
}

export function painelAberturas(dados: Dados, filtro: FiltroDeAnalise = {}, porRound = eventosPorRound(dados)): PainelAberturas {
  const time = zero();
  const porJogador = dados.jogadores.map(() => ({ ...zero(), somaK: 0, nK: 0, somaD: 0, nD: 0 }));
  const geral = { w: 0, l: 0 };
  let rounds = 0;
  let semJogador = 0;
  for (const i of roundsDaAnalise(dados, filtro)) {
    const r = dados.rounds[i]!;
    somarResultado(geral, r);
    if (r.duelo === null) continue;
    rounds++;
    const dono = r.duelista === null ? undefined : porJogador[r.duelista];
    if (!dono) semJogador++;
    for (const s of [time, dono]) {
      if (!s) continue;
      if (r.duelo === 'OPK') {
        s.opk++;
        somarResultado(s.comOpk, r);
      } else {
        s.opd++;
        somarResultado(s.comOpd, r);
      }
    }
    if (!dono) continue;
    const linha = linhaDoTempo(dados, i, porRound[i] ?? []);
    // Sem a ordem certa, não dá para saber qual das kills dele foi a primeira.
    const relogio = linha.ordem ? (lanceDaAbertura(dados, linha)?.relogio ?? null) : null;
    if (relogio === null) continue;
    if (r.duelo === 'OPK') {
      dono.somaK += relogio;
      dono.nK++;
    } else {
      dono.somaD += relogio;
      dono.nD++;
    }
  }
  const media = (soma: number, n: number): Media => ({ quantos: n, media: n === 0 ? null : soma / n });
  return {
    rounds,
    semJogador,
    geral,
    time,
    jogadores: porJogador.map(({ somaK, nK, somaD, nD, ...s }, n) => ({
      jogador: dados.jogadores[n]?.nome ?? '',
      ...s,
      parteDosOpk: parte(s.opk, time.opk),
      parteDosOpd: parte(s.opd, time.opd),
      relogioDoOpk: media(somaK, nK),
      relogioDoOpd: media(somaD, nD),
    })),
  };
}
