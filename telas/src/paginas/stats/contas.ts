/** As contas da tela Stats: somam os mapas e eventos escolhidos. Os números vêm prontos da fonte, por mapa e evento (shared/stats.ts). */
import type { LadoDosStats, NumerosDoJogador, NumerosDoTime, Stats } from '../../../../shared/stats.ts';

export const TODOS = '';

/** '' = sem filtro. */
export interface Escolhas {
  mapa: string;
  evento: string;
  time: string;
  operador: string;
  lado: '' | LadoDosStats;
}

const LADOS: readonly LadoDosStats[] = ['Attack', 'Defense'];
const umaCasa = (parte: number, total: number): number | null => (total > 0 ? Math.round((parte / total) * 1000) / 10 : null);

/** O que passa no filtro; sem filtro, tudo. */
function escolhidos<T>(de: Record<string, T>, qual: string): [string, T][] {
  if (qual === TODOS) return Object.entries(de);
  return Object.hasOwn(de, qual) ? [[qual, de[qual]!]] : [];
}
const noFiltro = <T>(mapas: Record<string, Record<string, T>>, { mapa, evento }: Escolhas): T[] =>
  escolhidos(mapas, mapa).flatMap(([, eventos]) => escolhidos(eventos, evento).map(([, n]) => n));

/** A soma de um campo que pode faltar. */
const somar = <T extends object>(linhas: readonly T[], campo: keyof T): number => linhas.reduce((n, l) => n + (Number(l[campo]) || 0), 0);

export interface LinhaDeTime {
  nome: string;
  logo: string;
  mapas: number;
  /** Com um lado escolhido, só os dele. */
  rounds: number;
  wr: number | null;
  atkWr: number | null;
  defWr: number | null;
}

export function linhasDosTimes(stats: Stats, escolhas: Escolhas): LinhaDeTime[] {
  return escolhidos(stats.times, escolhas.time).flatMap(([nome, { logo, mapas }]) => {
    const n = noFiltro<NumerosDoTime>(mapas, escolhas);
    const [atk, def] = [somar(n, 'atk_total'), somar(n, 'def_total')];
    const [atkW, defW] = [somar(n, 'atk_wins'), somar(n, 'def_wins')];
    const rounds = escolhas.lado === 'Attack' ? atk : escolhas.lado === 'Defense' ? def : atk + def;
    if (rounds === 0) return [];
    return [{ nome, logo, mapas: somar(n, 'maps'), rounds, wr: umaCasa(atkW + defW, atk + def), atkWr: umaCasa(atkW, atk), defWr: umaCasa(defW, def) }];
  });
}

export interface LinhaDeBomb {
  mapa: string;
  bomb: string;
  rounds: number;
  atkWr: number | null;
  defWr: number | null;
}

/**
 * Sem time, um round conta para os dois lados, e ATK% e DEF% somam 100. Com um time, cada lado tem os rounds dele: as duas não somam 100, e
 * a coluna Rounds segue o lado escolhido.
 */
export function linhasDosBombs(stats: Stats, escolhas: Escolhas): LinhaDeBomb[] {
  const { time, evento, lado } = escolhas;
  return escolhidos(stats.bombsites, escolhas.mapa).flatMap(([mapa, bombs]) =>
    Object.entries(bombs).flatMap(([bomb, dados]) => {
      if (time === TODOS) {
        const n = escolhidos(dados.global, evento).map(([, v]) => v);
        const rounds = somar(n, 'rounds');
        return rounds === 0 ? [] : [{ mapa, bomb, rounds, atkWr: umaCasa(somar(n, 'atk_wins'), rounds), defWr: umaCasa(somar(n, 'def_wins'), rounds) }];
      }
      const doTime = Object.hasOwn(dados.por_time, time) ? escolhidos(dados.por_time[time]!, evento).map(([, lados]) => lados) : [];
      const [atk, def] = LADOS.map((l) => doTime.flatMap((lados) => lados[l] ?? [])) as [{ rounds: number; wins: number }[], { rounds: number; wins: number }[]];
      const [atkR, defR] = [somar(atk, 'rounds'), somar(def, 'rounds')];
      const rounds = (lado === 'Defense' ? 0 : atkR) + (lado === 'Attack' ? 0 : defR);
      return rounds === 0 ? [] : [{ mapa, bomb, rounds, atkWr: umaCasa(somar(atk, 'wins'), atkR), defWr: umaCasa(somar(def, 'wins'), defR) }];
    }),
  );
}

export interface LinhaDeJogador {
  chave: string;
  nome: string;
  time: string;
  logo: string;
  rounds: number;
  kills: number;
  deaths: number;
  kpr: number;
  kost: number | null;
  hs: number | null;
  plants: number;
  clutches: number;
}

export function linhasDosJogadores(stats: Stats, escolhas: Escolhas): LinhaDeJogador[] {
  return Object.entries(stats.jogadores).flatMap(([chave, { nome, time, logo, mapas }]) => {
    if (escolhas.time !== TODOS && time !== escolhas.time) return [];
    const n = noFiltro<Partial<NumerosDoJogador>>(mapas, escolhas);
    const rounds = somar(n, 'rounds');
    if (rounds === 0) return [];
    const kills = somar(n, 'kills');
    const peso = somar(n, 'kost_weight');
    const kost = peso > 0 ? somar(n, 'kost_sum') / peso : null;
    return [{
      chave, nome, time, logo, rounds, kills,
      deaths: somar(n, 'deaths'),
      kpr: Math.round((kills / rounds) * 100) / 100,
      // a fonte dá ora em fração, ora já em porcentagem
      kost: kost === null ? null : Math.round(kost <= 1 ? kost * 100 : kost),
      // kill de gadget não tem como ser headshot
      hs: umaCasa(somar(n, 'headshots'), kills - somar(n, 'gadget_kills')),
      plants: somar(n, 'plants'),
      clutches: somar(n, 'clutches'),
    }];
  });
}

export interface LinhaDeOperador {
  nome: string;
  picks: number;
  bans: number;
  presenca: number;
  wr: number | null;
}

export function linhasDosOperadores(stats: Stats, escolhas: Escolhas): LinhaDeOperador[] {
  const { operador, lado } = escolhas;
  return escolhidos(stats.operadores, operador).flatMap(([nome, { picks: dosPicks, bans: dosBans }]) => {
    const n = noFiltro(dosPicks, escolhas).flatMap((lados) => LADOS.filter((l) => lado === TODOS || l === lado).flatMap((l) => lados[l] ?? []));
    const picks = somar(n, 'picks');
    const bans = somar(noFiltro(dosBans, escolhas).filter((b) => lado === TODOS || !b.lado || b.lado === lado), 'total');
    return picks + bans === 0 ? [] : [{ nome, picks, bans, presenca: picks + bans, wr: umaCasa(somar(n, 'wins'), picks) }];
  });
}
