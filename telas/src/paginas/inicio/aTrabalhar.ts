/**
 * "Strats To Work On" e "Maps To Work On", da Home: só o que está abaixo de 50%, nas regras do analista.
 *  - strats: a mais jogada primeiro; no empate, a de pior winrate. Ataque e defesa separados.
 *  - mapas: primeiro os bombs abaixo de 50% (o mapa com mais deles vem antes), depois o winrate do lado (o pior antes). Cada mapa mostra
 *    só o lado, ou os dois, com o problema.
 */
import { type Dados, type FiltroBase, type Lado, type LinhaDeBomb, painelBombStats } from '../../../../shared/painel/src/index.ts';
import { contasDasStrats, doLado, type Strat } from '../strats/contas';
import type { MapaNaLista, Taxa } from './contas';

/** Com menos rounds com W ou L que isto, a porcentagem ainda não diz nada: um bomb jogado uma vez e perdido teria 0%. */
export const MINIMO_DE_ROUNDS = 3;

export const LADOS = ['atk', 'def'] as const;

/** Abaixo de 50% como sai escrito: 49,6% aparece "50%" e fica de fora. */
const fraca = ({ n, valor }: { n: number; valor: number }): boolean => n >= MINIMO_DE_ROUNDS && Math.round(100 * valor) < 50;

export function stratsATrabalhar(dados: Dados, filtro: FiltroBase): Record<Lado, Strat[]> {
  const fracas = contasDasStrats(dados, filtro)
    .strats.filter((s) => fraca({ n: s.w + s.l, valor: s.winPctDecididos }))
    .sort((a, b) => b.vezes - a.vezes || a.winPctDecididos - b.winPctDecididos);
  return { atk: doLado(fracas, 'atk'), def: doLado(fracas, 'def') };
}

/** Quantas de cada lado entram em `total` linhas: metade para cada um, e o que um não usa fica para o outro. */
export function repartir(listas: Record<Lado, readonly Strat[]>, total: number): Record<Lado, number> {
  const metade = Math.ceil(total / 2);
  const def = Math.min(listas.def.length, Math.max(total - metade, total - listas.atk.length));
  return { atk: Math.min(listas.atk.length, total - def), def };
}

export interface BombFraco {
  nome: string;
  taxa: Taxa;
}
export interface LadoFraco {
  lado: Lado;
  taxa: Taxa;
  /** O de menor winrate primeiro. */
  bombs: BombFraco[];
}
export interface MapaFraco {
  mapa: string;
  /** O ataque primeiro. */
  lados: LadoFraco[];
}

const taxaDoBomb = ({ w, l, winPctDecididos }: LinhaDeBomb): Taxa => ({ w, n: w + l, valor: winPctDecididos });

/** `mapas`: os da Home, com o winrate de cada lado. Contam todos os bombs, também o que a conta da planilha perde pelo nome. */
export function mapasATrabalhar(dados: Dados, filtro: FiltroBase, mapas: readonly MapaNaLista[]): MapaFraco[] {
  const dosBombs = new Map(painelBombStats(dados, filtro, { igualPlanilha: false }).mapas.map((m) => [m.mapa.toLowerCase(), m]));
  const fracos = mapas.flatMap((m): MapaFraco[] => {
    const painel = dosBombs.get(m.mapa.toLowerCase());
    const lados = LADOS.flatMap((lado): LadoFraco[] => {
      const bombs = (painel?.[lado] ?? [])
        .map((b) => ({ nome: b.nome, taxa: taxaDoBomb(b) }))
        .filter((b) => fraca(b.taxa))
        .sort((a, b) => a.taxa.valor - b.taxa.valor || b.taxa.n - a.taxa.n);
      return bombs.length > 0 || fraca(m[lado]) ? [{ lado, taxa: m[lado], bombs }] : [];
    });
    return lados.length ? [{ mapa: m.mapa, lados }] : [];
  });
  const quantos = (m: MapaFraco): number => m.lados.reduce((s, l) => s + l.bombs.length, 0);
  const pior = (m: MapaFraco): number => Math.min(...m.lados.map((l) => (l.taxa.n > 0 ? l.taxa.valor : 1)));
  return fracos.sort((a, b) => quantos(b) - quantos(a) || pior(a) - pior(b) || a.mapa.localeCompare(b.mapa));
}
