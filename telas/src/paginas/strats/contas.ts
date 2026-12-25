/**
 * A aba Strats: cada strat de cada mapa, bomb e lado, com os números da aba Strats Stats da planilha (é a mesma conta do
 * cartão "Strats" de Maps, para todos os mapas do filtro de uma vez).
 */
import { passa } from '../../../../shared/painel/src/filtros.ts';
import { bombCurto, type Dados, type FiltroBase, type Lado, type LinhaDeStrat, painelStratsStats } from '../../../../shared/painel/src/index.ts';
import { mapasDosDados } from '../../nucleo/pool';
import { dosBombs, roundsDosBombs } from '../rounds/contas';

export interface Strat extends LinhaDeStrat {
  chave: string;
  mapa: string;
  lado: Lado;
}

export interface ContasDasStrats {
  strats: Strat[];
  /** Rounds do filtro sem o nome da strat. */
  semNome: number;
}

const chaveDe = (mapa: string, lado: Lado, bomb: string, strat: string): string => `${mapa}|${lado}|${bomb}|${strat}`.toLowerCase();

/** Da mais feita para a menos; no empate, a de melhor winrate. `bombs` são os marcados no filtro, como no endereço. */
export function contasDasStrats(todos: Dados, filtro: FiltroBase, lado: Lado | '' = '', bombs = ''): ContasDasStrats {
  const dados = roundsDosBombs(todos, bombs);
  const lados = lado ? [lado] : (['atk', 'def'] as const);
  const strats: Strat[] = [];
  let semNome = 0;
  for (const mapa of mapasDosDados(dados)) {
    const painel = painelStratsStats(dados, { ...filtro, mapa });
    for (const l of lados) {
      semNome += painel.semStrat[l];
      for (const linha of painel[l]) strats.push({ ...linha, mapa, lado: l, chave: chaveDe(mapa, l, linha.bomb, linha.strat) });
    }
  }
  strats.sort((a, b) => b.vezes - a.vezes || b.winPctDecididos - a.winPctDecididos || a.strat.localeCompare(b.strat) || a.chave.localeCompare(b.chave));
  return { strats, semNome };
}

/** Só as de um lado, na mesma ordem: ataque e defesa nunca aparecem no mesmo quadro. */
export const doLado = (strats: readonly Strat[], lado: Lado): Strat[] => strats.filter((s) => s.lado === lado);

const semAcento = (x: string): string => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Todas as palavras têm que estar no nome da strat, do mapa ou do bomb. */
export function buscarStrats(strats: readonly Strat[], texto: string): readonly Strat[] {
  const palavras = semAcento(texto).split(/\s+/).filter(Boolean);
  if (!palavras.length) return strats;
  return strats.filter((s) => {
    const onde = semAcento(`${s.strat} ${s.mapa} ${s.bomb} ${bombCurto(s.bomb)}`);
    return palavras.every((p) => onde.includes(p));
  });
}

/** Quantos rounds com W ou L uma strat precisa para entrar nas melhores ou nas piores, do mais exigente ao menos. */
export const MINIMOS_DOS_EXTREMOS = [10, 5, 3] as const;

/** Com pelo menos estas strats de cada lado, o mínimo já serve. */
const BASTAM = 3;

export interface Extremos {
  /** Quantos rounds cada uma tem pelo menos. */
  minimo: number;
  /** Acima de 50%, a de maior winrate primeiro. */
  melhores: Strat[];
  /** Abaixo de 50%, a de menor winrate primeiro. */
  piores: Strat[];
}

/**
 * As melhores e as piores, só pelos rounds com vitória ou derrota na planilha (com 50% certos, nem uma nem outra); no empate, a que
 * tem mais rounds diz mais.
 * `minimo` 0 = o mais exigente que ainda enche os dois lados: 10 vezes com o ano inteiro, menos num filtro com poucos rounds.
 */
export function extremosDasStrats(strats: readonly Strat[], minimo = 0): Extremos {
  const com = (n: number): Extremos => {
    const servem = strats.filter((s) => s.w + s.l >= n).sort((a, b) => b.w + b.l - (a.w + a.l));
    return {
      minimo: n,
      melhores: servem.filter((s) => s.winPctDecididos > 0.5).sort((a, b) => b.winPctDecididos - a.winPctDecididos),
      piores: servem.filter((s) => s.winPctDecididos < 0.5).sort((a, b) => a.winPctDecididos - b.winPctDecididos),
    };
  };
  if (minimo > 0) return com(minimo);
  const cheio = (e: Extremos): number => Math.min(e.melhores.length, BASTAM) + Math.min(e.piores.length, BASTAM);
  const nenhuma: Extremos = { minimo: MINIMOS_DOS_EXTREMOS.at(-1)!, melhores: [], piores: [] };
  return MINIMOS_DOS_EXTREMOS.map(com).reduce((melhor, e) => (cheio(e) > cheio(melhor) ? e : melhor), nenhuma);
}

/** O primeiro e o último dia dos rounds do filtro. */
export function diasDasStrats(dados: Dados, filtro: FiltroBase, lado: Lado | '' = '', bombs = ''): { inicio: number; fim: number } | null {
  const ok = passa(filtro);
  const noBomb = dosBombs(bombs);
  let inicio = Infinity;
  let fim = -Infinity;
  for (const r of dados.rounds) {
    if (r.dia === null || r.lado === null || (lado && r.lado !== lado) || !noBomb(r) || !ok(r)) continue;
    inicio = Math.min(inicio, r.dia);
    fim = Math.max(fim, r.dia);
  }
  return fim < inicio ? null : { inicio, fim };
}

/** As posições em `dados.rounds` dos rounds da strat, o mais novo primeiro. */
export function roundsDaStrat(dados: Dados, filtro: FiltroBase, s: Pick<Strat, 'chave'>): number[] {
  const ok = passa(filtro);
  return dados.rounds
    .flatMap((r, i) => (r.lado !== null && r.strat !== '' && chaveDe(r.mapa, r.lado, r.bomb, r.strat) === s.chave && ok(r) ? [i] : []))
    .sort((a, b) => (dados.rounds[b]!.dia ?? 0) - (dados.rounds[a]!.dia ?? 0) || b - a);
}
