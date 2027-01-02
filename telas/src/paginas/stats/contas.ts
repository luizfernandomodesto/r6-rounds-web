/** As contas da tela Stats: somam os mapas e eventos escolhidos. Os números vêm prontos da fonte, por mapa e evento (shared/stats.ts). */
import type { LadoDosStats, NumerosDoJogador, NumerosDoTime, Stats } from '../../../../shared/stats.ts';
import type { Ordem } from '../../componentes/ordem';
import { ordenarLinhas } from '../../componentes/ordem';
import { rating } from '../../../../shared/painel/src/index.ts';
import { type Taxa, taxa } from '../inicio/contas';
import type { Evento } from './eventos';

/** O que conta. `mapa` e `bomb`: '' = todos. `eventos`: null = todos. */
export interface Recorte {
  mapa: string;
  bomb: string;
  eventos: ReadonlySet<string> | null;
}
export const TUDO: Recorte = { mapa: '', bomb: '', eventos: null };

/** Os três winrates de rounds de um time. */
export type Metrica = 'geral' | 'atk' | 'def';
export const METRICAS: readonly Metrica[] = ['geral', 'atk', 'def'];
type Winrates = Record<Metrica, Taxa>;

const LADOS: readonly LadoDosStats[] = ['Attack', 'Defense'];
const ehDoMapa = (de: string, mapa: string): boolean => mapa === '' || de === mapa;
const valores = <T>(porEvento: Record<string, T>, eventos: Recorte['eventos']): T[] => Object.entries(porEvento).flatMap(([e, n]) => (eventos === null || eventos.has(e) ? [n] : []));
const noRecorte = <T>(mapas: Record<string, Record<string, T>>, { mapa, eventos }: Recorte): T[] => Object.entries(mapas).flatMap(([m, porEvento]) => (ehDoMapa(m, mapa) ? valores(porEvento, eventos) : []));

/** A soma de um campo que pode faltar. */
const somar = <T extends object>(linhas: readonly T[], campo: keyof T): number => linhas.reduce((n, l) => n + (Number(l[campo]) || 0), 0);

const winrates = (atkW: number, atkN: number, defW: number, defN: number): Winrates => ({ geral: taxa(atkW + defW, atkN + defN), atk: taxa(atkW, atkN), def: taxa(defW, defN) });

/** Os rounds de um time e os mapas que ele ganhou e perdeu. */
export interface NumerosDaEquipe extends Winrates {
  ganhos: number;
  perdidos: number;
}
const daEquipe = (n: readonly NumerosDoTime[]): NumerosDaEquipe => ({
  ...winrates(somar(n, 'atk_wins'), somar(n, 'atk_total'), somar(n, 'def_wins'), somar(n, 'def_total')),
  ganhos: somar(n, 'overtimes_won'),
  perdidos: somar(n, 'overtimes_lost'),
});

// ---------------------------------------------------------------- o ranking

export interface TimeNoRanking extends NumerosDaEquipe {
  nome: string;
  logo: string;
}

type PorLado = Partial<Record<LadoDosStats, { rounds: number; wins: number }>>;
const daListaDeLados = (lados: readonly PorLado[]): Winrates => {
  const [atk, def] = LADOS.map((l) => lados.flatMap((x) => x[l] ?? [])) as [{ rounds: number; wins: number }[], { rounds: number; wins: number }[]];
  return winrates(somar(atk, 'wins'), somar(atk, 'rounds'), somar(def, 'wins'), somar(def, 'rounds'));
};

/**
 * Todos os times com algum round no recorte. Com um bomb, os números são os do bomb; `pelosBombs` soma os bombs também sem nenhum escolhido,
 * para a conta que não vê os números dos times.
 */
export function rankingDeTimes(stats: Stats, recorte: Recorte, pelosBombs = false): TimeNoRanking[] {
  if (!recorte.bomb && !pelosBombs) {
    return Object.entries(stats.times).flatMap(([nome, { logo, mapas }]) => {
      const n = daEquipe(noRecorte(mapas, recorte));
      return n.geral.n > 0 ? [{ nome, logo, ...n }] : [];
    });
  }
  const lados = new Map<string, PorLado[]>();
  for (const [mapa, bombs] of Object.entries(stats.bombsites)) {
    if (!ehDoMapa(mapa, recorte.mapa)) continue;
    for (const [bomb, { por_time }] of Object.entries(bombs)) {
      if (recorte.bomb && bomb !== recorte.bomb) continue;
      for (const [time, porEvento] of Object.entries(por_time)) lados.set(time, [...(lados.get(time) ?? []), ...valores(porEvento, recorte.eventos)]);
    }
  }
  return [...lados].flatMap(([nome, l]) => {
    const n = daListaDeLados(l);
    return n.geral.n > 0 ? [{ nome, logo: stats.times[nome]?.logo ?? '', ...n, ganhos: 0, perdidos: 0 }] : [];
  });
}

/** Quantos rounds do recorte a fonte detalhou, e quantos foram jogados. */
export interface Cobertura {
  n: number;
  total: number;
}
/** Abaixo disto a tela diz quantos rounds o quadro cobre. */
const QUASE_TUDO = 0.95;

/**
 * Os bombs e os operadores a fonte só tem de uma parte das partidas: 3% dos rounds no Six Invitational, perto de 83% no ano. null = quase
 * tudo, ou a conta não vê os números dos times e não há com o que comparar.
 */
export function cobertura(stats: Stats, de: 'bombs' | 'operadores', { mapa, eventos }: Recorte, time = ''): Cobertura | null {
  const recorte = { mapa, bomb: '', eventos };
  // num round jogam dois times: somando todos, cada um conta duas vezes
  const jogos = time ? 1 : 2;
  const total = Math.round((time ? numerosDaEquipe(stats, time, recorte).geral.n : rankingDeTimes(stats, recorte).reduce((s, t) => s + t.geral.n, 0)) / jogos);
  const n =
    de === 'bombs'
      ? time
        ? bombsDaEquipe(stats, time, recorte).reduce((s, b) => s + b.atk.n + b.def.n, 0)
        : bombsDoCenario(stats, recorte).reduce((s, b) => s + b.rounds, 0)
      : // cinco operadores por time em cada round
        Math.round(LADOS.reduce((s, lado) => s + linhasDosOperadores(stats, lado, recorte, time).reduce((x, o) => x + o.picks.n, 0), 0) / 5 / jogos);
  return total > 0 && n < total * QUASE_TUDO ? { n, total } : null;
}

/** O menor mínimo de rounds para entrar na disputa: num mapa (ou mais) e num bomb. */
export const PISO = { mapa: 12, bomb: 6 } as const;

/**
 * Com quantos rounds um time entra na disputa: um terço do que o time do meio da lista jogou, e nunca menos que o piso. Um número fixo não
 * serve: num mapa em um evento são 20 rounds, e no ano inteiro passam de 400.
 */
export function minimoEntre(rounds: readonly number[], piso: number): number {
  const n = rounds.filter((x) => x > 0).sort((a, b) => a - b);
  return Math.max(piso, Math.round((n[Math.floor(n.length / 2)] ?? 0) / 3));
}
export const minimoDeRounds = (lista: readonly TimeNoRanking[], metrica: Metrica, noBomb: boolean): number => minimoEntre(lista.map((t) => t[metrica].n), noBomb ? PISO.bomb : PISO.mapa);

export const COLUNAS_DO_RANKING = ['time', 'mapas', 'rounds', 'atk', 'def', 'geral'] as const;
export type ColunaDoRanking = (typeof COLUNAS_DO_RANKING)[number];
/** O winrate que a ordem compara; as colunas que não são de winrate ficam com o do lado escolhido. */
export const metricaDa = (coluna: string, doLado: Metrica): Metrica => METRICAS.find((m) => m === coluna) ?? doLado;

const VALOR: Readonly<Record<ColunaDoRanking, (t: TimeNoRanking) => number | string | null>> = {
  time: (t) => t.nome,
  mapas: (t) => (t.ganhos + t.perdidos > 0 ? t.ganhos / (t.ganhos + t.perdidos) : null),
  rounds: (t) => t.geral.n,
  atk: (t) => (t.atk.n ? t.atk.valor : null),
  def: (t) => (t.def.n ? t.def.valor : null),
  geral: (t) => t.geral.valor,
};

export interface TimeNaDisputa extends TimeNoRanking {
  /** O lugar dele por este winrate; null = jogou pouco, e fica no fim, fora da disputa. */
  lugar: number | null;
}

/** Na ordem pedida. Empate no winrate: quem jogou mais. O lugar é sempre o do winrate, do maior para o menor, em qualquer ordem. */
export function disputar(lista: readonly TimeNoRanking[], metrica: Metrica, minimo: number, ordem?: Ordem, doLado: Metrica = 'geral'): TimeNaDisputa[] {
  const porRounds = [...lista].sort((a, b) => b[metrica].n - a[metrica].n || a.nome.localeCompare(b.nome));
  const dentro = ordenarLinhas(porRounds.filter((t) => t[metrica].n >= minimo), VALOR[metrica], 'descending').map((t, i) => ({ ...t, lugar: i + 1 }));
  const fora = ordenarLinhas(porRounds.filter((t) => t[metrica].n < minimo), VALOR[metrica], 'descending').map((t) => ({ ...t, lugar: null }));
  const coluna = COLUNAS_DO_RANKING.find((c) => c === ordem?.id);
  if (!ordem || !coluna) return [...dentro, ...fora];
  if (coluna === 'time') return ordenarLinhas([...dentro, ...fora], VALOR.time, ordem.sentido);
  // com um lado escolhido, a coluna Rounds é a dele
  if (coluna === 'rounds') return ordenarLinhas([...dentro, ...fora], (t) => t[doLado].n, ordem.sentido);
  return [...ordenarLinhas(dentro, VALOR[coluna], ordem.sentido), ...ordenarLinhas(fora, VALOR[coluna], ordem.sentido)];
}

/** O primeiro lugar; undefined = ninguém jogou o bastante. */
export function melhorTime(lista: readonly TimeNoRanking[], metrica: Metrica, noBomb: boolean): TimeNaDisputa | undefined {
  return disputar(lista, metrica, minimoDeRounds(lista, metrica, noBomb)).find((t) => t.lugar === 1);
}

// ---------------------------------------------------------------- os bombs

export interface BombDoCenario {
  mapa: string;
  bomb: string;
  rounds: number;
  /** Os dois lados juntos dão 100%: cada round conta uma vez. */
  atk: Taxa;
  def: Taxa;
}

/** Quanto o ataque e a defesa ganham em cada bomb, somando todos os times. */
export function bombsDoCenario(stats: Stats, { mapa, eventos }: Recorte): BombDoCenario[] {
  return Object.entries(stats.bombsites).flatMap(([m, bombs]) =>
    Object.entries(bombs).flatMap(([bomb, { global }]) => {
      if (!ehDoMapa(m, mapa)) return [];
      const n = valores(global, eventos);
      const rounds = somar(n, 'rounds');
      return rounds > 0 ? [{ mapa: m, bomb, rounds, atk: taxa(somar(n, 'atk_wins'), rounds), def: taxa(somar(n, 'def_wins'), rounds) }] : [];
    }),
  );
}

/** Os bombs de um mapa, todos os do ano: são os do filtro. */
export const bombsDoMapa = (stats: Stats, mapa: string): string[] => Object.keys(stats.bombsites[mapa] ?? {}).sort((a, b) => a.localeCompare(b));

// ---------------------------------------------------------------- uma equipe

export const numerosDaEquipe = (stats: Stats, time: string, recorte: Recorte): NumerosDaEquipe => daEquipe(noRecorte(stats.times[time]?.mapas ?? {}, recorte));

export interface MapaDaEquipe extends NumerosDaEquipe {
  mapa: string;
}
/** Os mapas da fonte, também os que o time não jogou (sem nenhum round). */
export const mapasDaEquipe = (stats: Stats, time: string, eventos: Recorte['eventos']): MapaDaEquipe[] => stats.meta.mapas.map((mapa) => ({ mapa, ...numerosDaEquipe(stats, time, { mapa, bomb: '', eventos }) }));

export interface BombDaEquipe {
  mapa: string;
  bomb: string;
  atk: Taxa;
  def: Taxa;
}
export function bombsDaEquipe(stats: Stats, time: string, { mapa, eventos }: Recorte): BombDaEquipe[] {
  return Object.entries(stats.bombsites).flatMap(([m, bombs]) =>
    ehDoMapa(m, mapa)
      ? Object.entries(bombs).map(([bomb, { por_time }]) => {
          const { atk, def } = daListaDeLados(valores(por_time[time] ?? {}, eventos));
          return { mapa: m, bomb, atk, def };
        })
      : [],
  );
}

export interface EventoDaEquipe extends NumerosDaEquipe {
  evento: Evento;
}
/** Só os eventos com algum round do time, na ordem que veio (a do ano). */
export const eventosDaEquipe = (stats: Stats, time: string, mapa: string, eventos: readonly Evento[]): EventoDaEquipe[] =>
  eventos.map((evento) => ({ evento, ...numerosDaEquipe(stats, time, { mapa, bomb: '', eventos: new Set([evento.slug]) }) })).filter((e) => e.geral.n > 0);

/** A liga de cada time: aquela em que ele mais jogou. Quem só tem torneio internacional fica com ''. */
export function ligaDaEquipe(stats: Stats, time: string, eventos: readonly Evento[]): string {
  const rounds = new Map<string, number>();
  for (const { evento, geral } of eventosDaEquipe(stats, time, '', eventos)) if (evento.liga) rounds.set(evento.liga, (rounds.get(evento.liga) ?? 0) + geral.n);
  return [...rounds].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

// ---------------------------------------------------------------- jogadores e operadores

export interface LinhaDeJogador {
  chave: string;
  nome: string;
  time: string;
  logo: string;
  foto: string;
  rounds: number;
  kills: number;
  deaths: number;
  /** A conta do site (shared/painel/src/rating.ts) com os números da fonte; null = sem KOST. */
  rating: number | null;
  kd: number;
  kpr: number;
  kost: number | null;
  hs: number | null;
  /** Dos primeiros duelos, os que ele ganhou. */
  opk: Taxa;
  plants: number;
  clutches: number;
}

export function linhasDosJogadores(stats: Stats, recorte: Recorte, doTime = ''): LinhaDeJogador[] {
  return Object.entries(stats.jogadores).flatMap(([chave, { nome, time, logo, foto = '', mapas }]) => {
    if (doTime && time !== doTime) return [];
    const n = noRecorte<Partial<NumerosDoJogador>>(mapas, recorte);
    const rounds = somar(n, 'rounds');
    if (rounds === 0) return [];
    const [kills, deaths] = [somar(n, 'kills'), somar(n, 'deaths')];
    const peso = somar(n, 'kost_weight');
    const daFonte = peso > 0 ? somar(n, 'kost_sum') / peso : null;
    // a fonte dá ora em fração, ora já em porcentagem
    const kost = daFonte === null || daFonte <= 1 ? daFonte : daFonte / 100;
    // kill de gadget não tem como ser headshot
    const deArma = kills - somar(n, 'gadget_kills');
    const [opk, opd] = [somar(n, 'opening_kills'), somar(n, 'opening_deaths')];
    const [plants, clutches] = [somar(n, 'plants'), somar(n, 'clutches')];
    return [{
      chave, nome, time, logo, foto, rounds, kills, deaths,
      kd: kills / Math.max(1, deaths),
      kpr: kills / rounds,
      kost,
      // raro: a fonte conta mais headshots do que as kills que sobram
      hs: deArma > 0 ? Math.min(1, somar(n, 'headshots') / deArma) : null,
      opk: taxa(opk, opk + opd),
      plants, clutches,
      rating: kost === null ? null : rating({ rounds, kills, vivos: Math.max(0, rounds - deaths), kost: kost * rounds, opk, opd, umContraX: clutches, plants }),
    }];
  });
}

export interface LinhaDeOperador {
  nome: string;
  /** Os rounds em que ele foi usado, e quantos foram ganhos. */
  picks: Taxa;
  bans: number;
}

/** Os operadores de um lado, do mais usado ao menos. Com um time, os que ele usou e os que ele baniu. */
export function linhasDosOperadores(stats: Stats, lado: LadoDosStats, recorte: Recorte, doTime = ''): LinhaDeOperador[] {
  return Object.entries(stats.operadores)
    .flatMap(([nome, { picks: dosPicks, bans: dosBans }]) => {
      const n = noRecorte(dosPicks, recorte).flatMap((lados) => (doTime ? lados.por_time?.[doTime]?.[lado] : lados[lado]) ?? []);
      const b = noRecorte(dosBans, recorte).filter((x) => x.lado === lado);
      const bans = b.reduce((s, x) => s + (doTime ? (x.por_time?.[doTime] ?? 0) : (x.total ?? 0)), 0);
      const picks = taxa(somar(n, 'wins'), somar(n, 'picks'));
      return picks.n + bans === 0 ? [] : [{ nome, picks, bans }];
    })
    .sort((a, b) => b.picks.n - a.picks.n || b.bans - a.bans || a.nome.localeCompare(b.nome));
}
