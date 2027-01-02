/**
 * As partidas oficiais: o que o coletor (ferramentas/partidas) lê na fonte, manda assinado e o site mostra na tela Official Matches.
 * São um mundo à parte da planilha: os times daqui não são os dos treinos, mesmo quando o nome é igual. Nome e logo são os da fonte, e
 * nada daqui usa os nomes, os apelidos nem as logos de lá (shared/times.ts), nem o contrário (testes/nome-cru.test.ts confere).
 */
import { ehDia } from './goals.ts';

/** 2 = com os números de cada time e placar que pode faltar. As guardadas no formato 1 aparecem na tela e são relidas sozinhas, uma vez. */
export const FORMATO_DAS_PARTIDAS = 2;

/** null = a fonte não tem o número: nunca vira zero. */
export interface MapaDaPartida {
  nome: string;
  placar1: number | null;
  placar2: number | null;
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
/** Os números de um time na partida, em %. null = a fonte não tem. */
export interface NumerosDoTime {
  time: 1 | 2;
  plants: number | null;
  retake: number | null;
  /** Rounds ganhos com um jogador a mais (5v4) e com um a menos (4v5). */
  com5v4: number | null;
  com4v5: number | null;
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
  placar1: number | null;
  placar2: number | null;
  mapas: MapaDaPartida[];
  veto: PassoDoVeto[];
  /** Um por time; vazio = a fonte não tem. */
  numeros: NumerosDoTime[];
  jogadores: JogadorDaPartida[];
}

const NUMEROS_DO_JOGADOR = ['rating', 'kills', 'deaths', 'opk', 'opd', 'clutches', 'plants', 'hs', 'kost', 'trades', 'vivo'] as const satisfies readonly (keyof JogadorDaPartida)[];
const NUMEROS_DO_TIME = ['plants', 'retake', 'com5v4', 'com4v5'] as const satisfies readonly (keyof NumerosDoTime)[];

// ---------------------------------------------------------------- conferir

export const FORMATO_DO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const FORMATO_DO_HASH = /^[0-9a-f]{64}$/;
export const MAXIMO_DO_TEXTO_DA_PARTIDA = 120;
const LIMITES = { mapas: 9, veto: 30, numeros: 2, jogadores: 30 } as const;

const ehTexto = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '' && x.length <= MAXIMO_DO_TEXTO_DA_PARTIDA;
const ehInteiro = (x: unknown, maximo = 999): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= maximo;
const ehPlacar = (x: unknown): x is number | null => x === null || ehInteiro(x);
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
  if (!soCom(p, ['id', 'campeonato', 'fase', 'dia', 'formato', 'ordem', 'time1', 'time2', 'placar1', 'placar2', 'mapas', 'veto', 'numeros', 'jogadores'])) return null;
  const { id, campeonato, fase, dia, formato, ordem, time1, time2, placar1, placar2, mapas, veto, numeros, jogadores } = p;
  if (typeof id !== 'string' || !FORMATO_DO_ID.test(id) || !ehTexto(campeonato) || !(fase === null || ehTexto(fase)) || typeof dia !== 'string' || !ehDia(dia)) return null;
  if (!ehInteiro(formato, 9) || !ehInteiro(ordem, 100_000) || !ehTexto(time1) || !ehTexto(time2) || !ehPlacar(placar1) || !ehPlacar(placar2)) return null;
  if (!ehLista(mapas, LIMITES.mapas) || !ehLista(veto, LIMITES.veto) || !ehLista(numeros, LIMITES.numeros) || !ehLista(jogadores, LIMITES.jogadores)) return null;

  const saida: Partida = { id, campeonato, fase, dia, formato, ordem, time1, time2, placar1, placar2, mapas: [], veto: [], numeros: [], jogadores: [] };
  for (const m of mapas) {
    const { nome, placar1: a, placar2: b } = m;
    if (!soCom(m, ['nome', 'placar1', 'placar2']) || !ehTexto(nome) || !ehPlacar(a) || !ehPlacar(b)) return null;
    saida.mapas.push({ nome, placar1: a, placar2: b });
  }
  for (const v of veto) {
    const { passo, time, acao, mapa } = v;
    const qual = ACOES_DO_VETO.find((a) => a === acao);
    if (!soCom(v, ['passo', 'time', 'acao', 'mapa']) || !ehInteiro(passo) || !qual || !ehTexto(mapa) || (qual === 'restou' ? time !== null : !ehTime(time))) return null;
    saida.veto.push({ passo, time: time as 1 | 2 | null, acao: qual, mapa });
  }
  for (const n of numeros) {
    const { time } = n;
    if (!soCom(n, ['time', ...NUMEROS_DO_TIME]) || !ehTime(time) || !NUMEROS_DO_TIME.every((c) => ehNumero(n[c])) || saida.numeros.some((x) => x.time === time)) return null;
    saida.numeros.push({ time, ...(Object.fromEntries(NUMEROS_DO_TIME.map((c) => [c, n[c]])) as Record<(typeof NUMEROS_DO_TIME)[number], number | null>) });
  }
  for (const j of jogadores) {
    const { time, apelido } = j;
    if (!soCom(j, ['time', 'apelido', ...NUMEROS_DO_JOGADOR]) || !ehTime(time) || !ehTexto(apelido) || !NUMEROS_DO_JOGADOR.every((n) => ehNumero(j[n]))) return null;
    saida.jogadores.push({ time, apelido, ...(Object.fromEntries(NUMEROS_DO_JOGADOR.map((n) => [n, j[n]])) as Record<(typeof NUMEROS_DO_JOGADOR)[number], number | null>) });
  }
  return saida;
}

/** As partes de uma partida que vêm da página dela. */
export const PARTES_DA_PAGINA = ['mapas', 'veto', 'numeros', 'jogadores'] as const;
export type ParteDaPagina = (typeof PARTES_DA_PAGINA)[number];
/** Quantos dados de verdade há numa parte: os null não contam. */
const quantosDados = (parte: readonly object[]): number => parte.flatMap((linha) => Object.values(linha) as unknown[]).filter((v) => v !== null).length;
/** O que só diz de quem é a linha. */
const DE_QUEM_E: ReadonlySet<string> = new Set(['time', 'apelido', 'nome']);
/** A parte não traz nada: nem linha, ou só linhas com traços no lugar dos números. */
const semNada = (parte: readonly object[]): boolean => parte.every((linha) => Object.entries(linha).every(([campo, v]) => v === null || DE_QUEM_E.has(campo)));

/**
 * A lida agora, sem perder o que a guardada já tinha: a parte que veio vazia, ou só com traços, fica como estava. `comErro` = a página trouxe "#N/A" em algum
 * lugar; aí também fica a parte que voltaria com menos dados do que antes. Sem erro na página, menos dados é correção da fonte, e vale.
 */
export function semPerder(antes: Partida, agora: Partida, comErro: boolean): Partida {
  const perde = (parte: ParteDaPagina): boolean => antes[parte].length > 0 && (agora[parte].length === 0 || (semNada(agora[parte]) && !semNada(antes[parte])) || (comErro && quantosDados(agora[parte]) < quantosDados(antes[parte])));
  const ficam = Object.fromEntries(PARTES_DA_PAGINA.filter(perde).map((parte) => [parte, antes[parte]]));
  // (um placar que virou traço num mapa só: o de antes, daquele mapa)
  const mapas = agora.mapas.map((m) => {
    const dele = antes.mapas.find((a) => a.nome === m.nome);
    return { nome: m.nome, placar1: m.placar1 ?? dele?.placar1 ?? null, placar2: m.placar2 ?? dele?.placar2 ?? null };
  });
  return { ...agora, mapas, fase: agora.fase ?? antes.fase, placar1: agora.placar1 ?? antes.placar1, placar2: agora.placar2 ?? antes.placar2, ...ficam };
}

/** Uma guardada, no formato de agora. As do formato 1 não tinham os números dos times. */
export const abrirPartida = (corpo: string): Partida => ({ numeros: [], ...(JSON.parse(corpo) as Omit<Partida, 'numeros'> & { numeros?: NumerosDoTime[] }) });
export const doFormatoAntigo = (corpo: string): boolean => !('numeros' in (JSON.parse(corpo) as object));

// ---------------------------------------------------------------- o filtro, que fica no banco do site

export const COMO_COMBINAR = ['qualquer', 'as_duas'] as const;
export interface ConfigDasPartidas {
  /** Todas as partidas da fonte: as duas listas ficam guardadas, mas não valem. `dias` continua valendo. */
  tudo: boolean;
  /** O começo do nome do campeonato: "Liga Tal 2031" leva "Liga Tal 2031 Stage 1" e "Stage 2". */
  campeonatos: string[];
  /** Os times, com o nome inteiro que a fonte usa. */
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
export const CONFIG_INICIAL: ConfigDasPartidas = { tudo: false, campeonatos: [], times: [], combinar: 'qualquer', dias: null, pausa: 2000, teto: 60, intervalo: 6 };
export const LIMITES_DA_CONFIG = { dias: [1, 3650], pausa: [1000, 60_000], teto: [1, 200], intervalo: [1, 168] } as const;
export const MAXIMO_DE_NOMES_NO_FILTRO = 60;

const palavrasDe = (texto: string): string[] => texto.normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, '').toLowerCase().trim().split(/\s+/).filter(Boolean);
const comecaCom = (texto: string, comeco: string): boolean => {
  const [palavras, procuradas] = [palavrasDe(texto), palavrasDe(comeco)];
  return procuradas.length > 0 && procuradas.every((p, i) => palavras[i] === p);
};

/** Maiúscula, acento e espaço a mais não contam; o resto do nome, sim: "Pandas" não acha "Pandas.BR". */
const nomeComparavel = (nome: string): string => nome.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

type Jogo = Pick<Partida, 'campeonato' | 'time1' | 'time2'>;
export const temFiltro = (c: ConfigDasPartidas): boolean => c.tudo || c.campeonatos.length + c.times.length > 0;
const eDoCampeonato = (nome: string, p: Jogo): boolean => comecaCom(p.campeonato, nome);
const eDoTime = (nome: string, p: Jogo): boolean => [p.time1, p.time2].some((t) => nomeComparavel(t) === nomeComparavel(nome));

/** A partida é das que o administrador escolheu. Com as duas listas vazias, nenhuma é. */
export function estaNoFiltro(c: ConfigDasPartidas, p: Jogo): boolean {
  if (c.tudo) return true;
  const [porCampeonato, porTime] = [c.campeonatos.some((n) => eDoCampeonato(n, p)), c.times.some((n) => eDoTime(n, p))];
  return c.combinar === 'as_duas' && c.campeonatos.length > 0 && c.times.length > 0 ? porCampeonato && porTime : porCampeonato || porTime;
}

/** Os nomes do filtro que não acharam partida nenhuma: quase sempre é um erro de digitação. */
export const semPartida = (c: ConfigDasPartidas, partidas: readonly Jogo[]): string[] =>
  c.tudo ? [] : [...c.campeonatos.filter((n) => !partidas.some((p) => eDoCampeonato(n, p))), ...c.times.filter((n) => !partidas.some((p) => eDoTime(n, p)))];

// ---------------------------------------------------------------- as logos, que também são as da fonte

/** Toda logo vira um WebP que cabe neste quadro: 3 pontos da imagem para cada um da tela. */
export const QUADRO_DA_LOGO_OFICIAL = { largura: 144, altura: 108 } as const;
/** Prontas, elas têm uns 5 KB; a maior, 10. */
export const MAXIMO_DA_LOGO_OFICIAL = 32 * 1024;
export const MAXIMO_DE_LOGOS_POR_ENVIO = 40;
export const MAXIMO_DE_TIMES_POR_ENVIO = 2 * 200;
/** O caminho de uma imagem dentro da própria fonte: nunca um endereço de fora, nem um caminho que sobe de pasta. */
export const ehCaminhoDeLogo = (x: unknown): x is string => typeof x === 'string' && x.length <= 200 && /^\/(?![/\\])[^\\?#\p{C}]+\.(?:png|webp|jpe?g|gif|avif|svg)$/iu.test(x) && !/(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(x) && !/^\/(?:api|_next)\//i.test(x);

/** O caminho da logo de um time, pelo nome que a fonte usa. */
export interface LogoDoTimeOficial {
  nome: string;
  logo: string;
}
/** O que o site já tem de uma logo. */
export interface LogoJaGuardada {
  caminho: string;
  marca: MarcaDaPagina | null;
  /** Quando foi pedida à fonte pela última vez. */
  vistaEm: number;
  /** false = da última vez não deu: o time aparece com as iniciais. */
  tem: boolean;
}
export interface EnvioDasLogos {
  formato: typeof FORMATO_DAS_PARTIDAS;
  hora: number;
  /** `imagem` é o WebP em base64; null = não mudou, ou não deu: a que houver continua. */
  logos: { caminho: string; marca: MarcaDaPagina | null; imagem: string | null }[];
}
export interface RespostaLogosOficiais {
  /** Por nome de time, prontas para o `src`. Quem não está aqui aparece com as iniciais. */
  logos: Record<string, string>;
}

// ---------------------------------------------------------------- o que o coletor e o servidor combinam

export const ROTAS_DO_COLETOR = { estado: '/api/envio/partidas/estado', gravar: '/api/envio/partidas', logos: '/api/envio/partidas/logos', falha: '/api/envio/partidas/falha' } as const;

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
  tem: Record<ParteDaPagina, boolean>;
  /** Guardada num formato de antes: falta ler os campos novos dela. */
  antiga?: true;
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
  /** As páginas que já vieram com defeito em outra rodada: são tentadas por último, e não contam para parar. */
  tortas: string[];
  partidas: PartidaJaGuardada[];
  logos: LogoJaGuardada[];
  times: LogoDoTimeOficial[];
}

/** A liga e a temporada de um campeonato, quando a fonte diz. */
export interface LigaDoCampeonato {
  campeonato: string;
  liga: string;
  temporada: number | null;
}

export interface EnvioDasPartidas {
  formato: typeof FORMATO_DAS_PARTIDAS;
  base: number;
  hora: number;
  relerAntesDe: number;
  /** `comErro` = a página trouxe "#N/A" em algum lugar (semPerder). */
  lidas: { partida: Partida; indice: string; marca: MarcaDaPagina | null; comErro: boolean }[];
  /** A fonte disse que a página não mudou (304): só a hora da leitura anda. */
  conferidas: { id: string; indice: string }[];
  fonte: ContagemDaFonte;
  sumidas: number;
  /** Quantas estão no filtro, e quantas dessas ainda faltam ler. */
  noFiltro: number;
  faltam: number;
  /** Os nomes do filtro que não acharam nada. */
  semPartida: string[];
  /** Páginas e linhas do índice que vieram tortas e ficaram de fora. */
  invalidas: number;
  /** Os ids dessas páginas. */
  tortas: string[];
  ligas: LigaDoCampeonato[];
  /** Onde está a logo dos times que apareceram; as imagens vão depois (EnvioDasLogos). */
  times: LogoDoTimeOficial[];
  /** A fonte caiu no meio: isto é o que já tinha sido lido, e a rodada não conta como completa. */
  parcial: { codigo: FalhaDoColetor; http: number | null } | null;
  /** O administrador disse que a fonte encolheu mesmo (virada de temporada). */
  aceitarQueda: boolean;
}
export interface RespostaDoEnvioDasPartidas {
  novas: number;
  atualizadas: number;
  inalteradas: number;
}
export const MAXIMO_DE_PARTIDAS_POR_ENVIO = 200;
export const MAXIMO_DE_TORTAS = 500;
export const MAXIMO_DE_LIGAS = 200;

/** Por que uma rodada parou. */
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

export type ResumoDaPartida = Omit<Partida, 'veto' | 'numeros' | 'jogadores'>;
export interface RespostaPartidas {
  partidas: ResumoDaPartida[];
  /** Só dos campeonatos que estão na lista. */
  ligas: LigaDoCampeonato[];
  /** Só para administrador. */
  situacao?: SituacaoDaSincronizacao;
}
export interface RespostaDaPartida {
  partida: Omit<Partida, 'veto' | 'numeros' | 'jogadores'> & { veto: PassoDoVeto[] | null; numeros: NumerosDoTime[] | null; jogadores: JogadorDaPartida[] | null };
}

export type FaseDaSincronizacao = 'sem_chave' | 'sem_filtro' | 'pausada' | 'falhou' | 'parcial' | 'nunca' | 'atrasada' | 'filtro_novo' | 'carregando' | 'em_dia';
export interface SituacaoDaSincronizacao {
  fase: FaseDaSincronizacao;
  /** A última rodada que leu tudo o que devia, com ou sem novidade. A parcial não conta. */
  sucessoEm: number | null;
  /** Só nas fases "falhou" (nada foi gravado) e "parcial" (o que já tinha sido lido entrou). */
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
