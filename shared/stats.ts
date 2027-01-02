/**
 * As estatísticas agregadas vindas do coletor de r6tv.online (ferramentas/scraper/).
 * São um mundo à parte da planilha: os dados
 * aqui são winrates, picks, bans e performance por mapa/evento/time/jogador, já
 * agregados na fonte, e não partida por partida.
 *
 * O coletor manda o JSON processado comprimido com gzip. O site confere, guarda e serve
 * com Content-Encoding: gzip e ETag, sem o que está escondido da conta (shared/visao.ts).
 */
export const ROTAS_DOS_STATS = {
  gravar: '/api/envio/stats',
} as const;

// ---------------------------------------------------------------- o conteúdo (quem monta é ferramentas/scraper/parser.py)

/** Mapa, e dentro dele evento. */
type PorMapa<T> = Record<string, Record<string, T>>;

export interface NumerosDoTime {
  atk_wins: number;
  atk_total: number;
  def_wins: number;
  def_total: number;
  maps: number;
  /**
   * Mapas ganhos e mapas perdidos, apesar do nome que o coletor dá: em todo mapa e evento os ganhos de uns são os perdidos dos outros, e com
   * um mapa só ganha sempre quem fez mais rounds.
   */
  overtimes_won?: number;
  overtimes_lost?: number;
  total_rounds: number;
  total_wins: number;
}
export interface TimeDosStats {
  logo: string;
  mapas: PorMapa<NumerosDoTime>;
}
export interface NumerosDoJogador {
  kills: number;
  deaths: number;
  opening_kills: number;
  opening_deaths: number;
  rounds: number;
  headshots: number;
  gadget_kills: number;
  kost_sum: number;
  kost_weight: number;
  plants: number;
  clutches: number;
}
export interface JogadorDosStats {
  nome: string;
  /** O time de hoje; os números são os do ano inteiro, também os de times anteriores. */
  time: string;
  logo: string;
  foto?: string;
  mapas: PorMapa<Partial<NumerosDoJogador>>;
}
export type LadoDosStats = 'Attack' | 'Defense';
type PicksPorLado = Partial<Record<LadoDosStats, { picks: number; wins: number }>>;
export interface OperadorDosStats {
  picks: PorMapa<PicksPorLado & { por_time?: Record<string, PicksPorLado> }>;
  /** `lado`: o do operador banido. `por_time`: quantas vezes cada time o baniu. */
  bans: PorMapa<{ total?: number; lado?: string; por_time?: Record<string, number> }>;
}
export interface BombDosStats {
  global: Record<string, { rounds: number; def_wins: number; atk_wins: number }>;
  /** Time, evento, lado. */
  por_time: Record<string, Record<string, Partial<Record<LadoDosStats, { rounds: number; wins: number }>>>>;
}
export interface Stats {
  meta: { mapas: string[]; eventos: string[]; coletado_em?: string; processado_em?: string };
  times: Record<string, TimeDosStats>;
  jogadores: Record<string, JogadorDosStats>;
  operadores: Record<string, OperadorDosStats>;
  bombsites: Record<string, Record<string, BombDosStats>>;
}

// ---------------------------------------------------------------- conferir e contar

const ehObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const todos = (x: unknown, serve: (v: Record<string, unknown>) => boolean): boolean => ehObjeto(x) && Object.values(x).every((v) => ehObjeto(v) && serve(v));
const ehPorMapa = (x: unknown): boolean => todos(x, (eventos) => todos(eventos, () => true));
const saoTextos = (x: unknown): boolean => Array.isArray(x) && x.every((v) => typeof v === 'string');

/** Tem tudo o que a tela percorre? Sem isto, um envio torto derrubaria a tela de todo mundo. */
export function ehStats(x: unknown): x is Stats {
  return (
    ehObjeto(x) &&
    ehObjeto(x.meta) && saoTextos(x.meta.mapas) && saoTextos(x.meta.eventos) &&
    todos(x.times, (t) => typeof t.logo === 'string' && ehPorMapa(t.mapas)) &&
    todos(x.jogadores, (j) => typeof j.nome === 'string' && typeof j.time === 'string' && typeof j.logo === 'string' && ehPorMapa(j.mapas)) &&
    todos(x.operadores, (o) => ehPorMapa(o.picks) && ehPorMapa(o.bans)) &&
    todos(x.bombsites, (bombs) => todos(bombs, (b) => todos(b.global, () => true) && todos(b.por_time, (eventos) => todos(eventos, () => true))))
  );
}

/** O tamanho de uma coleta: é por ele que se vê se a fonte veio pela metade. */
export interface ContagemDosStats {
  mapas: number;
  eventos: number;
  times: number;
  jogadores: number;
  operadores: number;
  bombsites: number;
  rounds: number;
}
const NO_TAMANHO = ['mapas', 'eventos', 'times', 'jogadores', 'operadores', 'bombsites', 'rounds'] as const satisfies readonly (keyof ContagemDosStats)[];

export function contarStats(s: Stats): ContagemDosStats {
  let rounds = 0;
  for (const { mapas } of Object.values(s.times)) for (const eventos of Object.values(mapas)) for (const n of Object.values(eventos)) rounds += Number(n.total_rounds) || 0;
  return {
    mapas: s.meta.mapas.length,
    eventos: s.meta.eventos.length,
    times: Object.keys(s.times).length,
    jogadores: Object.keys(s.jogadores).length,
    operadores: Object.keys(s.operadores).length,
    bombsites: Object.values(s.bombsites).reduce((n, bombs) => n + Object.keys(bombs).length, 0),
    rounds,
  };
}
export const statsVazios = (c: ContagemDosStats): boolean => NO_TAMANHO.some((n) => c[n] === 0);
/** Do que é aceito encolher: 10%. */
const QUEDA_ACEITA = 0.1;
export const statsEncolheram = (antes: ContagemDosStats, agora: ContagemDosStats): boolean => NO_TAMANHO.some((n) => agora[n] < antes[n] * (1 - QUEDA_ACEITA));

// ---------------------------------------------------------------- as respostas

export interface RespostaDoEnvioDosStats {
  /** `pausada`: um administrador voltou para uma versão anterior, e nada entra até ele retomar. */
  situacao: 'gravada' | 'sem_mudanca' | 'pausada';
  tamanho: number;
}

const HORA = 60 * 60 * 1000;
/** A coleta é uma vez por dia (.github/workflows/scraper.yml): duas perdidas e mais uma hora, porque o agendamento do GitHub costuma atrasar. */
export const STATS_ATRASADOS_DEPOIS_DE = (2 * 24 + 1) * HORA;

/** O que pede a atenção do administrador, do mais ao menos importante. Vai no cabeçalho X-Aviso de GET /api/stats, só para ele. */
export type AvisoDosStats = 'pausada' | 'recusada' | 'atrasada';

/** Por que a última coleta não entrou. */
export const RECUSAS_DOS_STATS = ['formato', 'vazia', 'muito_menor'] as const;
export type RecusaDosStats = (typeof RECUSAS_DOS_STATS)[number];

export interface RespostaAdminStats {
  /** null = ainda não chegou nada. `conferidaEm` = a última coleta que entrou ou que veio igual. */
  atual: { recebidaEm: number; conferidaEm: number; contagem: ContagemDosStats } | null;
  aviso: AvisoDosStats | null;
  recusa: { codigo: RecusaDosStats; quando: number } | null;
  pausa: { quem: string; quando: number } | null;
  /** Da mais nova à mais velha. */
  anteriores: { id: number; conferidaEm: number; contagem: ContagemDosStats }[];
  chave: { existe: boolean; criadaEm: number | null };
}
