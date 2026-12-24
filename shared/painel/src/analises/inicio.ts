/**
 * O que a primeira tela precisa além dos painéis da planilha: a série no tempo (por semana ou por dia) dos winrates por lado e
 * dos primeiros duelos, e o ranking de mapas com amostra mínima.
 * Os pontos saem das MESMAS linhas e pesos dos números da Homepage: somando todas (mais as sem data),
 * dá o que o painel mostra.
 */
import { CATALOGO } from '../catalogo.ts';
import { pesoDaLinha } from '../filtros.ts';
import type { FiltroHomepage, PainelHomepage } from '../paineis/homepage.ts';
import type { Dados, Dia, Lado, Opcoes } from '../tipos.ts';
import { parte, segundaDaSemana } from '../valores.ts';
import type { GanhosEPerdas } from './tipos.ts';

export interface PontoDaSerie {
  /** A segunda-feira da semana, ou o próprio dia na série por dia; null = os mapas e rounds sem data. */
  dia: Dia | null;
  /** Mapas jogados. */
  mapas: number;
  /** Rounds ganhos e perdidos no ataque e na defesa (placares ATK e DEF dos mapas). */
  atk: GanhosEPerdas;
  def: GanhosEPerdas;
  /** Primeiros duelos ganhos e perdidos (aba dos rounds). */
  opk: number;
  opd: number;
}

export function serieDaHomepage(dados: Dados, filtro: FiltroHomepage = {}, opcoes: Opcoes & { porDia?: boolean } = {}): PontoDaSerie[] {
  const catalogo = opcoes.catalogo ?? CATALOGO;
  const nomes = new Set((filtro.mapas ?? catalogo.filter((m) => m.naHomepage).map((m) => m.nome)).map((n) => n.toLowerCase()));
  const peso = pesoDaLinha(filtro, opcoes.igualPlanilha ?? true);
  const pontos = new Map<Dia | null, PontoDaSerie>();
  const ponto = (dia: Dia | null): PontoDaSerie => {
    const quando = dia === null || opcoes.porDia ? dia : segundaDaSemana(dia);
    let x = pontos.get(quando);
    if (!x) pontos.set(quando, (x = { dia: quando, mapas: 0, atk: { w: 0, l: 0 }, def: { w: 0, l: 0 }, opk: 0, opd: 0 }));
    return x;
  };
  for (const m of dados.mapas) {
    const p = peso(m);
    if (p === 0 || !nomes.has(m.mapa.toLowerCase())) continue;
    const x = ponto(m.dia);
    x.mapas += p;
    x.atk.w += p * (m.atk?.nos ?? 0);
    x.atk.l += p * (m.atk?.eles ?? 0);
    x.def.w += p * (m.def?.nos ?? 0);
    x.def.l += p * (m.def?.eles ?? 0);
  }
  for (const r of dados.rounds) {
    if (r.duelo === null || r.lado === null || !nomes.has(r.mapa.toLowerCase())) continue;
    const p = peso(r);
    if (p === 0) continue;
    const x = ponto(r.dia);
    if (r.duelo === 'OPK') x.opk += p;
    else x.opd += p;
  }
  return [...pontos.values()].sort((a, b) => (a.dia ?? 0) - (b.dia ?? 0));
}

export interface RoundsPorDuelo {
  /** Rounds ganhos e perdidos em que o primeiro duelo foi nosso (OPK) e em que foi deles (OPD), por lado. */
  opk: Record<Lado, GanhosEPerdas>;
  opd: Record<Lado, GanhosEPerdas>;
}

/**
 * O que aconteceu com o round depois do primeiro duelo, em cada mapa. As linhas e os pesos são os da Homepage ("Opens"): OPK e
 * OPD somam o mesmo que lá, menos os rounds sem W nem L, que não têm como entrar num winrate. Só os mapas com algum round.
 */
export function roundsPorDuelo(dados: Dados, filtro: FiltroHomepage = {}, opcoes: Opcoes = {}): ({ mapa: string } & RoundsPorDuelo)[] {
  const catalogo = opcoes.catalogo ?? CATALOGO;
  const nomes = filtro.mapas ?? catalogo.filter((m) => m.naHomepage).map((m) => m.nome);
  const peso = pesoDaLinha(filtro, opcoes.igualPlanilha ?? true);
  const zero = (): Record<Lado, GanhosEPerdas> => ({ atk: { w: 0, l: 0 }, def: { w: 0, l: 0 } });
  const mapas = new Map(nomes.map((mapa) => [mapa.toLowerCase(), { mapa, opk: zero(), opd: zero() }]));
  const comRounds = new Set<string>();
  for (const r of dados.rounds) {
    if (r.duelo === null || r.lado === null || (r.resultado !== 'W' && r.resultado !== 'L')) continue;
    const x = mapas.get(r.mapa.toLowerCase());
    const p = x ? peso(r) : 0;
    if (!x || p === 0) continue;
    x[r.duelo === 'OPK' ? 'opk' : 'opd'][r.lado][r.resultado === 'W' ? 'w' : 'l'] += p;
    comRounds.add(x.mapa);
  }
  return [...mapas.values()].filter((x) => comRounds.has(x.mapa));
}

/** Menos rounds que isto, o mapa não entra no ranking (aparece à parte, com a contagem). */
export const MINIMO_DE_ROUNDS_DO_MAPA = 12;

export interface MapaNoRanking {
  mapa: string;
  /** Rounds do lado escolhido. */
  rounds: number;
  w: number;
  winrate: number;
  /** Mapas jogados. */
  scrims: number;
}

export interface RankingDeMapas {
  /** Do maior winrate de rounds para o menor. */
  mapas: MapaNoRanking[];
  /** Com menos que o mínimo: fora do ranking, do mais jogado para o menos. */
  poucos: MapaNoRanking[];
  minimo: number;
}

export function rankingDeMapas(
  painel: PainelHomepage,
  lado: 'total' | 'atk' | 'def' = 'total',
  minimo = MINIMO_DE_ROUNDS_DO_MAPA,
): RankingDeMapas {
  const linhas = painel.mapas.map((m): MapaNoRanking => {
    const w = lado === 'total' ? m.atk.w + m.def.w : m[lado].w;
    const rounds = lado === 'total' ? m.atk.w + m.atk.l + m.def.w + m.def.l : m[lado].w + m[lado].l;
    return { mapa: m.mapa, rounds, w, winrate: parte(w, rounds), scrims: m.scrims };
  });
  return {
    mapas: linhas.filter((m) => m.rounds >= minimo).sort((a, b) => b.winrate - a.winrate || b.rounds - a.rounds),
    poucos: linhas.filter((m) => m.rounds > 0 && m.rounds < minimo).sort((a, b) => b.rounds - a.rounds),
    minimo,
  };
}
