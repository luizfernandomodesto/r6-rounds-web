/**
 * A aba Strats: cada strat de cada mapa, bomb e lado, com os números da aba Strats Stats da planilha (é a mesma conta do
 * cartão "Strats" de Maps, para todos os mapas do filtro de uma vez).
 */
import { passa } from '../../../../shared/painel/src/filtros.ts';
import { bombCurto, type Dados, type FiltroBase, type Lado, type LinhaDeStrat, painelStratsStats } from '../../../../shared/painel/src/index.ts';
import { MINIMO_PARA_A_COR } from '../../componentes/Operadores';
import { mapasDosDados } from '../../nucleo/pool';

/** Para ser a melhor ou a pior, a strat tem que ter pelo menos estes rounds já com W ou L (o mesmo mínimo da cor na lista). */
export const MINIMO_DO_DESTAQUE = MINIMO_PARA_A_COR;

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

/** Da mais feita para a menos; no empate, a de melhor winrate. */
export function contasDasStrats(dados: Dados, filtro: FiltroBase, lado: Lado | '' = '', bomb = ''): ContasDasStrats {
  const lados = lado ? [lado] : (['atk', 'def'] as const);
  const strats: Strat[] = [];
  let semNome = 0;
  for (const mapa of mapasDosDados(dados)) {
    const painel = painelStratsStats(dados, { ...filtro, mapa, bomb });
    for (const l of lados) {
      semNome += painel.semStrat[l];
      for (const linha of painel[l]) strats.push({ ...linha, mapa, lado: l, chave: chaveDe(mapa, l, linha.bomb, linha.strat) });
    }
  }
  strats.sort((a, b) => b.vezes - a.vezes || b.winPct - a.winPct || a.strat.localeCompare(b.strat) || a.chave.localeCompare(b.chave));
  return { strats, semNome };
}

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

export interface Destaques {
  maisFeita: Strat | null;
  melhor: Strat | null;
  pior: Strat | null;
}

/** A mais feita, a melhor e a pior (só pelos rounds com vitória ou derrota na planilha). Com uma strat só para comparar, não há "pior". */
export function destaquesDasStrats(strats: readonly Strat[]): Destaques {
  const comRounds = strats.filter((s) => s.w + s.l >= MINIMO_DO_DESTAQUE);
  // no empate, a que tem mais rounds diz mais
  const ordem = [...comRounds].sort((a, b) => b.winPctDecididos - a.winPctDecididos || b.vezes - a.vezes);
  const melhor = ordem[0] ?? null;
  const pior = [...comRounds].sort((a, b) => a.winPctDecididos - b.winPctDecididos || b.vezes - a.vezes)[0] ?? null;
  return { maisFeita: strats.reduce<Strat | null>((m, s) => (!m || s.vezes > m.vezes ? s : m), null), melhor, pior: pior === melhor ? null : pior };
}

/** O primeiro e o último dia dos rounds do filtro. */
export function diasDasStrats(dados: Dados, filtro: FiltroBase, lado: Lado | '' = '', bomb = ''): { inicio: number; fim: number } | null {
  const ok = passa(filtro);
  const doBomb = bomb.toLowerCase();
  let inicio = Infinity;
  let fim = -Infinity;
  for (const r of dados.rounds) {
    if (r.dia === null || r.lado === null || (lado && r.lado !== lado) || (doBomb && r.bomb.toLowerCase() !== doBomb) || !ok(r)) continue;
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
