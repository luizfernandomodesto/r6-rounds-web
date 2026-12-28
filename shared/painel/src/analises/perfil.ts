/** A tela de um jogador: os números principais (os mesmos da aba Individual Stats) e o por mapa. */
import { painelIndividualStats, type BlocoIndividual, type GrupoIndividual, type LinhaIndividual } from '../paineis/individualStats.ts';
import { ratingDoTime } from '../rating.ts';
import type { Dados, Dia, Opcoes } from '../tipos.ts';
import { kd, parte } from '../valores.ts';
import { operadorMaisUsado, painelOperadores } from './operadores.ts';
import { posicaoDoJogador, roundsDaAnalise } from './selecao.ts';
import type { FiltroDeAnalise, GanhosEPerdas } from './tipos.ts';

/** Para ser o melhor mapa do jogador, tem que ter pelo menos estes rounds com kills. */
export const MINIMO_DE_ROUNDS_DO_JOGADOR = 12;

export interface NumeroComMedia {
  valor: number;
  /** A média do time na mesma conta. */
  time: number;
}

export interface MapaDoJogador {
  mapa: string;
  /** Rounds com kills preenchidas: é deles que Rating, K/D, KOST e kills saem. */
  roundsComKills: number;
  kills: number;
  mortes: number;
  rating: number;
  kd: number;
  kost: number;
  opk: number;
  opd: number;
  /** Rounds ganhos e perdidos pelo time no mapa (aba dos rounds; a Homepage pode diferir). */
  atk: GanhosEPerdas;
  def: GanhosEPerdas;
}

export interface PerfilDoJogador {
  jogador: string;
  rounds: number;
  roundsComKills: number;
  kills: number;
  mortes: number;
  rating: NumeroComMedia;
  kd: NumeroComMedia;
  kpr: NumeroComMedia;
  /** Sobrevivência, de 0 a 1. */
  srv: NumeroComMedia;
  kost: NumeroComMedia;
  opk: number;
  opd: number;
  umContraX: number;
  objetivos: number;
  /** Maior Rating entre os mapas com o mínimo de rounds. */
  melhorMapa: MapaDoJogador | null;
  /** O operador mais usado de cada lado; null = a planilha não tem. */
  operadorAtk: { operador: string; rounds: number } | null;
  operadorDef: { operador: string; rounds: number } | null;
  /** O último dia com round no filtro (com ou sem kills preenchidas: o treino aconteceu). */
  ultimoDia: Dia | null;
  /** Do mais jogado para o menos. */
  mapas: MapaDoJogador[];
}

function linhaDe(bloco: BlocoIndividual, filtro: FiltroDeAnalise): GrupoIndividual {
  return filtro.lado ? bloco[filtro.lado] : bloco.geral;
}

/** null = o jogador não existe. O filtro de bomb não vale aqui (a aba Individual Stats não tem). */
export function perfilDoJogador(dados: Dados, nome: string, filtro: FiltroDeAnalise = {}, opcoes: Opcoes = {}): PerfilDoJogador | null {
  const p = posicaoDoJogador(dados, nome);
  if (p === null || p < 0) return null;
  const semBomb = { ...filtro, bomb: '' };
  const painel = painelIndividualStats(dados, filtro, opcoes);
  const rounds = roundsDaAnalise(dados, semBomb);

  const vitorias = new Map<string, Record<'atk' | 'def', GanhosEPerdas>>();
  let ultimoDia: Dia | null = null;
  for (const i of rounds) {
    const r = dados.rounds[i]!;
    if (r.dia !== null && (ultimoDia === null || r.dia > ultimoDia)) ultimoDia = r.dia;
    if (r.lado === null || r.resultado === null) continue;
    const k = r.mapa.toLowerCase();
    let v = vitorias.get(k);
    if (!v) vitorias.set(k, (v = { atk: { w: 0, l: 0 }, def: { w: 0, l: 0 } }));
    v[r.lado][r.resultado === 'W' ? 'w' : 'l']++;
  }

  const mapaFiltrado = filtro.mapa && filtro.mapa.toLowerCase() !== 'all' ? filtro.mapa.toLowerCase() : null;
  const mapas: MapaDoJogador[] = [];
  for (const bloco of painel.mapas) {
    const chave = (bloco.mapa ?? '').toLowerCase();
    if (mapaFiltrado !== null && chave !== mapaFiltrado) continue;
    const grupo = linhaDe(bloco, filtro);
    const l = grupo.jogadores[p] as LinhaIndividual;
    const v = vitorias.get(chave);
    if (grupo.roundsComKills === 0 && !v) continue;
    mapas.push({
      mapa: bloco.mapa ?? '',
      roundsComKills: grupo.roundsComKills,
      kills: l.kills,
      mortes: l.mortes,
      rating: l.rating,
      kd: l.kd,
      kost: l.kost,
      opk: l.opk,
      opd: l.opd,
      atk: v?.atk ?? { w: 0, l: 0 },
      def: v?.def ?? { w: 0, l: 0 },
    });
  }
  mapas.sort((a, b) => b.roundsComKills - a.roundsComKills || a.mapa.localeCompare(b.mapa));

  const blocoTotal = mapaFiltrado === null ? painel.total : painel.mapas.find((m) => m.mapa?.toLowerCase() === mapaFiltrado);
  const grupo = blocoTotal ? linhaDe(blocoTotal, filtro) : { rounds: 0, roundsComKills: 0, roundsComTrocas: 0, jogadores: [] };
  const zero: LinhaIndividual = { jogador: '', rating: 0, kills: 0, mortes: 0, kd: 0, kpr: 0, srv: 0, kost: 0, trocas: 0, mortesSabidas: 0, opk: 0, opd: 0, opkConversao: 0, umContraX: 0, objetivos: 0 };
  const l = grupo.jogadores[p] ?? zero;
  const soma = (f: (x: LinhaIndividual) => number): number => grupo.jogadores.reduce((s, x) => s + f(x), 0);
  const media = (f: (x: LinhaIndividual) => number): number => parte(soma(f), grupo.jogadores.length);

  const ops = painelOperadores(dados, semBomb, nome);

  return {
    jogador: dados.jogadores[p]!.nome,
    rounds: grupo.rounds,
    roundsComKills: grupo.roundsComKills,
    kills: l.kills,
    mortes: l.mortes,
    rating: { valor: l.rating, time: ratingDoTime(grupo.jogadores) },
    kd: { valor: l.kd, time: kd(soma((x) => x.kills), soma((x) => x.mortes)) },
    kpr: { valor: l.kpr, time: media((x) => x.kpr) },
    srv: { valor: l.srv, time: media((x) => x.srv) },
    kost: { valor: l.kost, time: media((x) => x.kost) },
    opk: l.opk,
    opd: l.opd,
    umContraX: l.umContraX,
    objetivos: l.objetivos,
    melhorMapa: mapas.filter((m) => m.roundsComKills >= MINIMO_DE_ROUNDS_DO_JOGADOR).sort((a, b) => b.rating - a.rating || b.roundsComKills - a.roundsComKills)[0] ?? null,
    operadorAtk: operadorMaisUsado(ops, 'atk'),
    operadorDef: operadorMaisUsado(ops, 'def'),
    ultimoDia,
    mapas,
  };
}
