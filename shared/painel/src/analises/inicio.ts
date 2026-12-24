/**
 * O que a primeira tela precisa além dos painéis da planilha: a série por semana dos winrates por lado e
 * dos primeiros duelos, e o ranking de mapas com amostra mínima.
 * As semanas saem das MESMAS linhas e pesos dos números da Homepage: somando todas (mais as sem data),
 * dá o que o painel mostra.
 */
import { CATALOGO } from '../catalogo.ts';
import { pesoDaLinha } from '../filtros.ts';
import type { FiltroHomepage, PainelHomepage } from '../paineis/homepage.ts';
import type { Dados, Dia, Opcoes } from '../tipos.ts';
import { parte, segundaDaSemana } from '../valores.ts';
import type { GanhosEPerdas } from './tipos.ts';

export interface PontoDaSerie {
  /** A segunda-feira da semana; null = os mapas e rounds sem data. */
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

export function serieDaHomepage(dados: Dados, filtro: FiltroHomepage = {}, opcoes: Opcoes = {}): PontoDaSerie[] {
  const catalogo = opcoes.catalogo ?? CATALOGO;
  const nomes = new Set((filtro.mapas ?? catalogo.filter((m) => m.naHomepage).map((m) => m.nome)).map((n) => n.toLowerCase()));
  const peso = pesoDaLinha(filtro, opcoes.igualPlanilha ?? true);
  const semanas = new Map<Dia | null, PontoDaSerie>();
  const ponto = (dia: Dia | null): PontoDaSerie => {
    const seg = dia === null ? null : segundaDaSemana(dia);
    let x = semanas.get(seg);
    if (!x) semanas.set(seg, (x = { dia: seg, mapas: 0, atk: { w: 0, l: 0 }, def: { w: 0, l: 0 }, opk: 0, opd: 0 }));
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
  return [...semanas.values()].sort((a, b) => (a.dia ?? 0) - (b.dia ?? 0));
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
