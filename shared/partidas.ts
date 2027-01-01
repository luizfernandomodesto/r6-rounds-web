/**
 * As partidas oficiais: o que o coletor (ferramentas/partidas) lê na fonte, manda assinado e o site mostra na tela Official Matches.
 * Não têm nada a ver com a planilha: nem o filtro, nem os números das outras telas passam por aqui.
 *
 * Nome de time, de mapa e de jogador fica sempre como a fonte escreve. Quem compara (chaveDoTime) ou mostra (getTeamDisplayName) faz a
 * conta na hora, e o original nunca se perde.
 */
import { ehDia } from './goals.ts';
import { chaveDoTime, chavesDaLogo, NOMES_DOS_TIMES } from './times.ts';

export const FORMATO_DAS_PARTIDAS = 1;

export interface MapaDaPartida {
  nome: string;
  placar1: number;
  placar2: number;
}
export const ACOES_DO_VETO = ['removeu', 'escolheu', 'restou'] as const;
export interface PassoDoVeto {
  passo: number;
  /** null = o mapa que restou: não é de ninguém. */
  time: 1 | 2 | null;
  acao: (typeof ACOES_DO_VETO)[number];
  mapa: string;
}
/** null = a fonte não tem o número. */
export interface JogadorDaPartida {
  time: 1 | 2;
  /** Como a fonte escreve, sem mexer em nada. */
  apelido: string;
  rating: number | null;
  kills: number | null;
  deaths: number | null;
  opk: number | null;
  opd: number | null;
  clutches: number | null;
  plants: number | null;
  /** Em %. */
  hs: number | null;
  kost: number | null;
  trades: number | null;
  /** Segundos vivo por round. */
  vivo: number | null;
}
export interface Partida {
  id: string;
  campeonato: string;
  fase: string | null;
  /** "2031-01-20" */
  dia: string;
  /** Melhor de quantos mapas. */
  formato: number;
  /** A ordem no dia, como a fonte dá. */
  ordem: number;
  time1: string;
  time2: string;
  /** Mapas ganhos; numa partida de um mapa só, os rounds dele. */
  placar1: number;
  placar2: number;
  mapas: MapaDaPartida[];
  veto: PassoDoVeto[];
  jogadores: JogadorDaPartida[];
}

const NUMEROS_DO_JOGADOR = ['rating', 'kills', 'deaths', 'opk', 'opd', 'clutches', 'plants', 'hs', 'kost', 'trades', 'vivo'] as const satisfies readonly (keyof JogadorDaPartida)[];

// ---------------------------------------------------------------- conferir

export const FORMATO_DO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const FORMATO_DO_HASH = /^[0-9a-f]{64}$/;
export const MAXIMO_DO_TEXTO_DA_PARTIDA = 120;
const LIMITES = { mapas: 9, veto: 30, jogadores: 30 } as const;

const ehTexto = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '' && x.length <= MAXIMO_DO_TEXTO_DA_PARTIDA;
const ehInteiro = (x: unknown, maximo = 999): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= maximo;
const ehNumero = (x: unknown): x is number | null => x === null || (typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 100_000);
const ehTime = (x: unknown): x is 1 | 2 => x === 1 || x === 2;
const ehLista = (x: unknown, maximo: number): x is Record<string, unknown>[] =>
  Array.isArray(x) && x.length <= maximo && x.every((y) => typeof y === 'object' && y !== null && !Array.isArray(y));
const soCom = (x: Record<string, unknown>, campos: readonly string[]): boolean => Object.keys(x).length === campos.length && campos.every((c) => Object.hasOwn(x, c));

/**
 * A partida conferida campo por campo, ou null. Sai sempre com os campos na mesma ordem: o texto dela (JSON) é o que diz se algo mudou,
 * e o coletor e o servidor têm que chegar ao mesmo.
 */
export function conferirPartida(dado: unknown): Partida | null {
  if (!ehLista([dado], 1)) return null;
  const p = dado as Record<string, unknown>;
  if (!soCom(p, ['id', 'campeonato', 'fase', 'dia', 'formato', 'ordem', 'time1', 'time2', 'placar1', 'placar2', 'mapas', 'veto', 'jogadores'])) return null;
  const { id, campeonato, fase, dia, formato, ordem, time1, time2, placar1, placar2, mapas, veto, jogadores } = p;
  if (typeof id !== 'string' || !FORMATO_DO_ID.test(id) || !ehTexto(campeonato) || !(fase === null || ehTexto(fase)) || typeof dia !== 'string' || !ehDia(dia)) return null;
  if (!ehInteiro(formato, 9) || !ehInteiro(ordem, 100_000) || !ehTexto(time1) || !ehTexto(time2) || !ehInteiro(placar1) || !ehInteiro(placar2)) return null;
  if (!ehLista(mapas, LIMITES.mapas) || !ehLista(veto, LIMITES.veto) || !ehLista(jogadores, LIMITES.jogadores)) return null;

  const saida: Partida = { id, campeonato, fase, dia, formato, ordem, time1, time2, placar1, placar2, mapas: [], veto: [], jogadores: [] };
  for (const m of mapas) {
    const { nome, placar1: a, placar2: b } = m;
    if (!soCom(m, ['nome', 'placar1', 'placar2']) || !ehTexto(nome) || !ehInteiro(a) || !ehInteiro(b)) return null;
    saida.mapas.push({ nome, placar1: a, placar2: b });
  }
  for (const v of veto) {
    const { passo, time, acao, mapa } = v;
    const qual = ACOES_DO_VETO.find((a) => a === acao);
    if (!soCom(v, ['passo', 'time', 'acao', 'mapa']) || !ehInteiro(passo) || !qual || !ehTexto(mapa) || (qual === 'restou' ? time !== null : !ehTime(time))) return null;
    saida.veto.push({ passo, time: time as 1 | 2 | null, acao: qual, mapa });
  }
  for (const j of jogadores) {
    const { time, apelido } = j;
    if (!soCom(j, ['time', 'apelido', ...NUMEROS_DO_JOGADOR]) || !ehTime(time) || !ehTexto(apelido) || !NUMEROS_DO_JOGADOR.every((n) => ehNumero(j[n]))) return null;
    saida.jogadores.push({ time, apelido, ...(Object.fromEntries(NUMEROS_DO_JOGADOR.map((n) => [n, j[n]])) as Record<(typeof NUMEROS_DO_JOGADOR)[number], number | null>) });
  }
  return saida;
}

/** A nova apagaria o que a guardada tem: a fonte veio pela metade. */
export const perdeDados = (antes: Partida, agora: Partida): boolean =>
  (['mapas', 'veto', 'jogadores'] as const).some((parte) => antes[parte].length > 0 && agora[parte].length === 0);

// ---------------------------------------------------------------- o filtro, que fica no banco do site

export const COMO_COMBINAR = ['qualquer', 'as_duas'] as const;
export interface ConfigDasPartidas {
  /** O começo do nome do campeonato: "Liga Tal 2031" leva "Liga Tal 2031 Stage 1" e "Stage 2". */
  campeonatos: string[];
  /** Os times, em qualquer jeito de escrever que chaveDoTime reconheça. */
  times: string[];
  /** Com as duas listas preenchidas: basta a partida estar numa delas, ou tem que estar nas duas. */
  combinar: (typeof COMO_COMBINAR)[number];
  /** Só as partidas dos últimos tantos dias; null = todas. */
  dias: number | null;
  /** Milissegundos entre um pedido e outro à fonte. */
  pausa: number;
  /** Páginas de partida lidas por rodada, no máximo. O resto fica para a próxima. */
  teto: number;
  /** De quantas em quantas horas o coletor roda: é o que diz quando a sincronização está atrasada. */
  intervalo: number;
}
export const CONFIG_INICIAL: ConfigDasPartidas = { campeonatos: [], times: [], combinar: 'qualquer', dias: null, pausa: 2000, teto: 60, intervalo: 6 };
export const LIMITES_DA_CONFIG = { dias: [1, 3650], pausa: [1000, 60_000], teto: [1, 200], intervalo: [1, 168] } as const;
export const MAXIMO_DE_NOMES_NO_FILTRO = 60;

const palavrasDe = (texto: string): string[] => texto.normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, '').toLowerCase().trim().split(/\s+/).filter(Boolean);
const comecaCom = (texto: string, comeco: string): boolean => {
  const [palavras, procuradas] = [palavrasDe(texto), palavrasDe(comeco)];
  return procuradas.length > 0 && procuradas.every((p, i) => palavras[i] === p);
};

type Jogo = Pick<Partida, 'campeonato' | 'time1' | 'time2'>;
export const temFiltro = (c: ConfigDasPartidas): boolean => c.campeonatos.length + c.times.length > 0;
const eDoCampeonato = (nome: string, p: Jogo): boolean => comecaCom(p.campeonato, nome);
const eDoTime = (nome: string, p: Jogo): boolean => [p.time1, p.time2].some((t) => chaveDoTime(t) === chaveDoTime(nome) && chaveDoTime(nome) !== '');

/** A partida é das que o administrador escolheu. Com as duas listas vazias, nenhuma é. */
export function estaNoFiltro(c: ConfigDasPartidas, p: Jogo): boolean {
  const [porCampeonato, porTime] = [c.campeonatos.some((n) => eDoCampeonato(n, p)), c.times.some((n) => eDoTime(n, p))];
  return c.combinar === 'as_duas' && c.campeonatos.length > 0 && c.times.length > 0 ? porCampeonato && porTime : porCampeonato || porTime;
}

/** Os nomes do filtro que não acharam partida nenhuma: quase sempre é um erro de digitação. */
export const semPartida = (c: ConfigDasPartidas, partidas: readonly Jogo[]): string[] => [
  ...c.campeonatos.filter((n) => !partidas.some((p) => eDoCampeonato(n, p))),
  ...c.times.filter((n) => !partidas.some((p) => eDoTime(n, p))),
];

/** O time do site: não está na lista dos adversários, mas joga as partidas oficiais. */
export const NOSSO_TIME = '100 Thieves';
const CONHECIDOS: ReadonlySet<string> = new Set([...Object.keys(NOMES_DOS_TIMES), chaveDoTime(NOSSO_TIME)]);
/** O site sabe que time é este (o de base conta pelo principal). `outros`: as chaves dos times do próprio site. */
export const eMapeado = (nome: string, outros: ReadonlySet<string>): boolean => chavesDaLogo(nome).some((c) => CONHECIDOS.has(c) || outros.has(c));

// ---------------------------------------------------------------- o que o coletor e o servidor combinam

export const ROTAS_DO_COLETOR = { estado: '/api/envio/partidas/estado', gravar: '/api/envio/partidas', falha: '/api/envio/partidas/falha' } as const;

/** O que a fonte tem ao todo, com ou sem o filtro: se cair muito de uma rodada para a outra, ela veio pela metade. */
export interface ContagemDaFonte {
  partidas: number;
  mapas: number;
  bans: number;
}
/** Do que é aceito encolher: 10%. */
export const QUEDA_ACEITA = 0.1;
export const caiuDemais = (antes: number, agora: number): boolean => agora < antes * (1 - QUEDA_ACEITA);
export const fonteEncolheu = (antes: ContagemDaFonte, agora: ContagemDaFonte): boolean => (['partidas', 'mapas', 'bans'] as const).some((n) => caiuDemais(antes[n], agora[n]));

/** O que a fonte devolveu com a página, para perguntar depois "mudou?" sem baixar de novo. */
export interface MarcaDaPagina {
  etag?: string;
  modificada?: string;
}
export interface PartidaJaGuardada {
  id: string;
  hash: string;
  /** O hash do que o índice da fonte dizia dela: se for outro, ela mudou. */
  indice: string;
  lidaEm: number;
  /** As três partes que nunca podem passar a vir vazias. */
  tem: { mapas: boolean; veto: boolean; jogadores: boolean };
  marca?: MarcaDaPagina;
}
export interface EstadoParaOColetor {
  pausada: boolean;
  config: ConfigDasPartidas;
  /** O número da última gravação. Volta no envio: se não for mais a última, o envio é velho. */
  base: number;
  /** As lidas antes desta hora têm que ser lidas de novo; 0 = nenhuma. Volta no envio, para o site saber que pedido foi cumprido. */
  relerAntesDe: number;
  /** A hora do site. Volta no envio: a leitura vale desde quando começou, e não desde quando foi gravada. */
  hora: number;
  /** A última rodada que deu certo. */
  sucessoEm: number | null;
  fonte: ContagemDaFonte | null;
  /** Quantas das guardadas a última rodada já não achou na fonte: só as que sumirem a mais contam como queda. */
  sumidas: number;
  partidas: PartidaJaGuardada[];
}

export interface EnvioDasPartidas {
  formato: typeof FORMATO_DAS_PARTIDAS;
  base: number;
  hora: number;
  relerAntesDe: number;
  lidas: { partida: Partida; indice: string; marca: MarcaDaPagina | null }[];
  /** A fonte disse que a página não mudou (304): só a hora da leitura anda. */
  conferidas: { id: string; indice: string }[];
  fonte: ContagemDaFonte;
  sumidas: number;
  /** Quantas estão no filtro, e quantas dessas ainda faltam ler. */
  noFiltro: number;
  faltam: number;
  /** Os nomes do filtro que não acharam nada. */
  semPartida: string[];
  /** Páginas que vieram tortas e ficaram de fora (só quando quem roda aceita alguma). */
  invalidas: number;
  /** O administrador disse que a fonte encolheu mesmo (virada de temporada). */
  aceitarQueda: boolean;
}
export interface RespostaDoEnvioDasPartidas {
  novas: number;
  atualizadas: number;
  inalteradas: number;
}
export const MAXIMO_DE_PARTIDAS_POR_ENVIO = 200;

/** Por que uma rodada parou sem gravar nada. */
export const FALHAS_DO_COLETOR = [
  'rede', // a fonte não respondeu
  'http', // respondeu com erro, mesmo depois das novas tentativas
  'negado', // 401 ou 403: o coletor para na hora, e não insiste
  'formato', // a página não tem mais o jeito que ele conhece
  'vazia',
  'encolheu', // veio com muito menos do que da última vez
  'invalidas', // páginas de partida tortas
  'interno',
] as const;
export type FalhaDoColetor = (typeof FALHAS_DO_COLETOR)[number];

// ---------------------------------------------------------------- o que as telas leem

export type ResumoDaPartida = Omit<Partida, 'veto' | 'jogadores'>;
export interface RespostaPartidas {
  partidas: ResumoDaPartida[];
  /** Só para administrador: os times que o site não conhece, como a fonte escreve. */
  naoMapeados?: string[];
  /** Só para administrador. */
  situacao?: SituacaoDaSincronizacao;
}
export interface RespostaDaPartida {
  partida: Omit<Partida, 'veto' | 'jogadores'> & { veto: PassoDoVeto[] | null; jogadores: JogadorDaPartida[] | null };
}

export type FaseDaSincronizacao = 'sem_chave' | 'sem_filtro' | 'pausada' | 'falhou' | 'nunca' | 'atrasada' | 'filtro_novo' | 'carregando' | 'em_dia';
export interface SituacaoDaSincronizacao {
  fase: FaseDaSincronizacao;
  /** A última rodada que terminou bem, com ou sem novidade. */
  sucessoEm: number | null;
  /** Só na fase "falhou". */
  falha: { codigo: FalhaDoColetor; http: number | null; quando: number } | null;
  /** Só na fase "pausada": quem parou, quando, e se foi por ter desfeito uma gravação. */
  pausa: { quem: string; quando: number; desfez: boolean } | null;
  faltam: number;
}
export interface GravacaoDasPartidas {
  id: number;
  quando: number;
  novas: number;
  atualizadas: number;
}
export interface RespostaAdminPartidas {
  situacao: SituacaoDaSincronizacao;
  config: ConfigDasPartidas;
  guardadas: number;
  semPartida: string[];
  invalidas: number;
  /** A última gravação, que dá para desfazer; null = nenhuma. */
  ultima: GravacaoDasPartidas | null;
  /** Todas estão marcadas para serem lidas de novo. */
  relendo: boolean;
  chave: { existe: boolean; criadaEm: number | null };
}

const HORA = 60 * 60 * 1000;
/** Duas rodadas perdidas e mais uma hora: o agendamento do GitHub costuma atrasar. */
export const atrasadaDepoisDe = (intervalo: number): number => (2 * intervalo + 1) * HORA;
