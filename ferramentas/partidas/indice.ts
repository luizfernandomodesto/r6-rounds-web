/** As duas páginas que dizem, de uma vez, tudo o que a fonte tem: as partidas, o placar de cada mapa e os mapas removidos. */
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { ContagemDaFonte, LigaDoCampeonato } from '../../shared/partidas.ts';
import { FORMATO_DO_ID } from '../../shared/partidas.ts';
import { ehDia } from '../../shared/goals.ts';
import { Parada } from './falha.ts';
import { ERRO_DE_PLANILHA } from './planilha.ts';
import { dadosDaPagina, valoresDe } from './rsc.ts';

const texto = z.string().trim().min(1).max(120);
const inteiro = z.int().min(0).max(999);
const Id = z.string().regex(FORMATO_DO_ID);
/** Do nome de time, de campeonato e de mapa não se tira nem um espaço: o `trim` só serve para recusar o vazio. */
const cru = z.string().refine((t) => texto.safeParse(t).success && !ERRO_DE_PLANILHA.test(t));
/** Placar que a fonte ainda não tem: null, e nunca zero. */
const placar = inteiro.nullable();

const PartidaNoIndice = z.object({
  id: Id,
  tournament: cru,
  team1: cru,
  team2: cru,
  score1: placar,
  score2: placar,
  format: z.int().min(0).max(9),
  date: z.iso.datetime({ offset: true }).transform((d) => d.slice(0, 10)).refine(ehDia),
  match_order: z.int().min(0).max(100_000).nullish().transform((n) => n ?? 0),
});
const MapaNoIndice = z.object({ match_id: Id, map_name: cru, score1: placar, score2: placar });
const BanNoIndice = z.object({ match_id: Id, team: cru, action: cru, map: cru, step: z.int() });
export type DoIndice = z.infer<typeof PartidaNoIndice> & { mapas: z.infer<typeof MapaNoIndice>[]; hash: string };

export interface Indice {
  partidas: DoIndice[];
  contagem: ContagemDaFonte;
  /** As que vieram tortas, só com o que deu para ler delas: as do filtro são contadas e ficam de fora. */
  tortas: { campeonato: string; time1: string; time2: string }[];
  ligas: LigaDoCampeonato[];
}

/** Uma linha torta ou outra pode ser sujeira da fonte; mais do que isto é a página que mudou. */
const TORTAS_ACEITAS = 0.05;

/** A maior lista com este nome: a página repete o nome em listas pequenas (o histórico de cada confronto). */
function listaDe(dados: string, nome: string): unknown[] {
  const listas = valoresDe(dados, nome).filter((v): v is unknown[] => Array.isArray(v));
  return listas.reduce<unknown[]>((maior, l) => (l.length > maior.length ? l : maior), []);
}

export function lerIndice(paginaInicial: string, estatisticas: string): Indice {
  const [inicial, numeros] = [dadosDaPagina(paginaInicial), dadosDaPagina(estatisticas)];
  if (inicial === '' || numeros === '') throw new Parada('formato', 'o índice da fonte veio sem dados dentro: a página mudou de jeito, ou não é ela');
  const [partidas, deNovo, mapas, bans] = [listaDe(inicial, 'matches'), listaDe(numeros, 'allMatches'), listaDe(numeros, 'rawMapData'), listaDe(numeros, 'rawBanData')];
  const contagem = { partidas: partidas.length, mapas: mapas.length, bans: bans.length };
  if (Object.values(contagem).some((n) => n === 0)) throw new Parada('vazia', `o índice da fonte veio vazio (${contagem.partidas} partidas, ${contagem.mapas} mapas, ${contagem.bans} bans)`);

  // a fonte diz quantas partidas tem: se a lista vier com outro número, ela foi cortada no meio
  const total = valoresDe(inicial, 'stats').map((s) => (s as { totalMatches?: unknown }).totalMatches).find((n) => typeof n === 'number');
  if (total === undefined) throw new Parada('formato', 'o índice da fonte não diz mais quantas partidas tem');
  if (total !== partidas.length || deNovo.length !== partidas.length) {
    throw new Parada('encolheu', `o índice veio cortado: ${partidas.length} partidas na lista, ${deNovo.length} nas estatísticas, ${total} no total que a fonte declara`);
  }

  const [asPartidas, osMapas, osBans] = [separar(PartidaNoIndice, partidas), separar(MapaNoIndice, mapas), separar(BanNoIndice, bans)];
  for (const [nome, { certas, tortas }] of [['partidas', asPartidas], ['mapas', osMapas], ['bans', osBans]] as const) {
    if (tortas.length > TORTAS_ACEITAS * (certas.length + tortas.length)) throw new Parada('formato', `a lista de ${nome} do índice mudou de jeito (${tortas.length} linhas que não entendi)`);
  }
  const semPlacar = asPartidas.certas.filter((p) => p.score1 === null || p.score2 === null).length;
  if (semPlacar > TORTAS_ACEITAS * partidas.length) throw new Parada('formato', `${semPlacar} partidas do índice vieram sem placar: a lista mudou de jeito`);
  const [porPartida, bansPorPartida] = [agrupar(osMapas.certas), agrupar(osBans.certas)];
  if (new Set(asPartidas.certas.map((p) => p.id)).size !== asPartidas.certas.length) throw new Parada('formato', 'o índice da fonte tem partidas com o mesmo ID');
  return {
    contagem,
    partidas: asPartidas.certas.map((p) => {
      const dela = porPartida.get(p.id) ?? [];
      return { ...p, mapas: dela, hash: hashDe([p, emOrdem(dela), emOrdem(bansPorPartida.get(p.id) ?? [])]) };
    }),
    tortas: asPartidas.tortas.map((t) => {
      const { tournament, team1, team2 } = (typeof t === 'object' && t !== null ? t : {}) as Record<string, unknown>;
      const [campeonato, time1, time2] = [tournament, team1, team2].map((x) => (typeof x === 'string' ? x : ''));
      return { campeonato: campeonato!, time1: time1!, time2: time2! };
    }),
    ligas: lerLigas(listaDe(inicial, 'leagues'), [...new Set(asPartidas.certas.map((p) => p.tournament))]),
  };
}

const LigaNoIndice = z.object({ name: cru, logo_key: cru, season: z.int().min(2000).max(2100).nullish().catch(null) });

/**
 * A liga de cada campeonato. O índice diz um campeonato de cada liga ("Liga Tal 2031 Kickoff"): os outros são os que começam igual, sem
 * contar a etapa. É só um enfeite da tela: o que não bater fica sem liga, e nada para por causa disto.
 */
function lerLigas(linhas: readonly unknown[], campeonatos: readonly string[]): LigaDoCampeonato[] {
  const ligas = separar(LigaNoIndice, linhas).certas.map((l) => ({ ...l, comeco: l.logo_key.replace(/\s+(?:kickoff|stage\s*\d+|playoffs?|finals?)\s*$/i, '') }));
  return campeonatos.flatMap((campeonato) => {
    const delas = ligas.filter(({ comeco }) => campeonato === comeco || campeonato.startsWith(`${comeco} `)).sort((x, y) => y.comeco.length - x.comeco.length);
    return delas[0] ? [{ campeonato, liga: delas[0].name, temporada: delas[0].season ?? null }] : [];
  });
}

const hashDe = (x: unknown): string => createHash('sha256').update(JSON.stringify(x)).digest('hex');
/** A ordem das linhas é do banco da fonte, e pode mudar sem nada ter mudado. */
const emOrdem = (linhas: readonly object[]): string[] => linhas.map((l) => JSON.stringify(l)).sort();

function separar<T>(schema: z.ZodType<T>, linhas: readonly unknown[]): { certas: T[]; tortas: unknown[] } {
  const [certas, tortas]: [T[], unknown[]] = [[], []];
  for (const linha of linhas) {
    const r = schema.safeParse(linha);
    if (r.success) certas.push(r.data);
    else tortas.push(linha);
  }
  return { certas, tortas };
}

function agrupar<T extends { match_id: string }>(linhas: readonly T[]): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const l of linhas) grupos.set(l.match_id, [...(grupos.get(l.match_id) ?? []), l]);
  return grupos;
}
