/**
 * KOS e KOST contados round a round.
 *   KOS: parte dos rounds em que o jogador matou, fez o objetivo ou saiu vivo. Não precisa de relógio.
 *   KOST: o mesmo, contando também o round em que ele morreu e foi trocado. Precisa da hora de todas as
 *         kills e mortes; sem a coluna "Opponent" a troca é uma estimativa (ver trocas.ts).
 * Não é o "KOST" da aba Individual Stats, que é uma fórmula sobre sobrevivência e kills por round.
 */
import type { Dados } from '../tipos.ts';
import { parte } from '../valores.ts';
import { linhaDoTempo } from './linhaDoTempo.ts';
import { Contador, eventosPorRound, roundsDaAnalise, temKills } from './selecao.ts';
import type { Cobertura, FiltroDeAnalise } from './tipos.ts';
import { JANELA_DE_TROCA, trocasDoRound } from './trocas.ts';

export interface KostDoJogador {
  jogador: string;
  /** De 0 a 1; null = nenhum round. */
  kos: number | null;
  kost: number | null;
  /** Mortes nos rounds do KOST, e quantas delas foram trocadas. */
  mortes: number;
  trocadas: number;
  parteTrocada: number;
  /** Kills nos rounds do KOST, e quantas delas trocaram um companheiro. */
  kills: number;
  trocas: number;
}

export interface PainelKost {
  /** Rounds do KOS (kills preenchidas e sem "?"). */
  roundsDoKos: number;
  coberturaDoKost: Cobertura;
  /** true = alguma troca foi decidida sem o nome do adversário. */
  aproximado: boolean;
  janelaDeTroca: number;
  jogadores: KostDoJogador[];
}

export function painelKost(dados: Dados, filtro: FiltroDeAnalise = {}, porRound = eventosPorRound(dados)): PainelKost {
  const conta = new Contador();
  const soma = dados.jogadores.map(() => ({ kos: 0, kost: 0, mortes: 0, trocadas: 0, kills: 0, trocas: 0 }));
  let roundsDoKos = 0;
  let roundsDoKost = 0;
  let aproximado = false;
  for (const i of roundsDaAnalise(dados, filtro)) {
    const r = dados.rounds[i]!;
    if (!temKills(r)) continue;
    if (r.kills.includes('?')) {
      conta.somar(false, ['kills-desconhecidas']);
      continue;
    }
    roundsDoKos++;
    const fez = dados.jogadores.map((_, p) => {
      const k = r.kills[p];
      return (typeof k === 'number' && k > 0) || (r.objetivos[p] ?? 0) > 0 || (r.mortes[p] ?? 0) === 0;
    });
    soma.forEach((s, p) => (s.kos += fez[p] ? 1 : 0));

    const linha = linhaDoTempo(dados, i, porRound[i] ?? []);
    const trocas = linha.ordem ? trocasDoRound(linha) : null;
    const usado = trocas !== null && ![...trocas.mortes.values()].includes(null);
    conta.somar(usado, usado ? [] : linha.ordem ? ['hora-faltando'] : linha.motivos);
    if (!usado) continue;
    roundsDoKost++;
    aproximado ||= trocas.aproximada;
    const trocado = dados.jogadores.map(() => false);
    for (const l of linha.lances) {
      const s = l.jogador === null ? undefined : soma[l.jogador];
      if (!s) continue;
      if (l.tipo === 'kill') {
        s.kills++;
        if (trocas.kills.has(l.evento)) s.trocas++;
      } else if (l.tipo === 'morte') {
        s.mortes++;
        if (trocas.mortes.get(l.evento)) {
          s.trocadas++;
          trocado[l.jogador!] = true;
        }
      }
    }
    soma.forEach((s, p) => (s.kost += fez[p] || trocado[p] ? 1 : 0));
  }
  return {
    roundsDoKos,
    coberturaDoKost: conta.pronta(),
    aproximado,
    janelaDeTroca: JANELA_DE_TROCA,
    jogadores: soma.map((s, p) => ({
      jogador: dados.jogadores[p]?.nome ?? '',
      kos: roundsDoKos === 0 ? null : s.kos / roundsDoKos,
      kost: roundsDoKost === 0 ? null : s.kost / roundsDoKost,
      mortes: s.mortes,
      trocadas: s.trocadas,
      parteTrocada: parte(s.trocadas, s.mortes),
      kills: s.kills,
      trocas: s.trocas,
    })),
  };
}
