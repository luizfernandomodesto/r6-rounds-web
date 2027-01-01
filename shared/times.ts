/**
 * Os times adversários pelo nome da planilha. É uma regra só para as telas e para o servidor: "Cloud9", "cloud 9" e "C9" são o mesmo
 * time, e a logo enviada em People (servidor/logos.ts) fica presa a esta chave.
 */
import { chaveDoTitulo } from './colunas.ts';

/** Cada time com logo no site (o nome do arquivo em telas/public/times) e os nomes que levam a ele, sem espaço, ponto nem maiúscula. */
export const NOMES_DOS_TIMES: Readonly<Record<string, readonly string[]>> = {
  m80: ['m80'],
  ssg: ['ssg', 'spacestation', 'spacestationgaming'],
  sr: ['shopify', 'shopifyrebellion', 'sr'],
  wc: ['wildcard', 'wc', 'wildcardgaming'],
  c9: ['cloud9', 'c9'],
  '5f': ['fivefears', '5f', '5fears'],
  dz: ['darkzero', 'dz', 'darkzeroesports'],
  packer: ['packer', 'forfun', 'forfunesports', '4fun'],
  ol: ['outlast', 'ol', 'outlastgaming'],
  cag: ['cyclops', 'cag', 'cagosaka', 'cyclopsathletegaming'],
  weibo: ['weibo', 'weibogaming', 'wbg'],
  fearx: ['fearx', 'bnkfearx'],
  falcons: ['falcons', 'teamfalcons'],
  faze: ['faze', 'fazeclan'],
  g2: ['g2', 'g2esports'],
  liquid: ['liquid', 'teamliquid', 'tl'],
  los: ['los'],
  vp: ['virtuspro', 'vp'],
  scarz: ['scarz'],
  secret: ['secret', 'teamsecret'],
  aelix: ['aelix'],
  arial: ['arialarise', 'arial', 'aa'],
  jj: ['jj', 'jjandco', 'jjnco', 'jjco'],
  hkm: ['hakikimori', 'hkm'],
  sesh: ['sesh', 'teamsesh'],
};
const TIME_DO_NOME: ReadonlyMap<string, string> = new Map(Object.entries(NOMES_DOS_TIMES).flatMap(([time, nomes]) => nomes.map((n) => [n, time] as const)));

const DE_BASE = '-academy';

/** Sem acento, espaço, ponto nem maiúscula. Letra de outro alfabeto fica: um time pode se chamar só com elas. */
const junto = (palavras: readonly string[]): string => palavras.join('').normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');

/**
 * A chave do time: a mesma para todo jeito de escrever o nome. O time de base tem a dele ("DarkZero AC" e "darkzero academy" são
 * "dz-academy"). '' = isto não é nome de time ("-", "?").
 */
export function chaveDoTime(nome: string): string {
  const palavras = nome.trim().toLowerCase().split(/\s+/);
  const inteiro = junto(palavras);
  const conhecido = TIME_DO_NOME.get(inteiro);
  if (conhecido) return conhecido;
  const base = /^(ac|acad|academy)$/.test(palavras.at(-1)!) ? junto(palavras.slice(0, -1)) : '';
  return base === '' ? inteiro : (TIME_DO_NOME.get(base) ?? base) + DE_BASE;
}

/** Onde procurar a logo de um time, em ordem: a dele e, se é um time de base, a do principal. */
export function chavesDaLogo(nome: string): string[] {
  const chave = chaveDoTime(nome);
  return chave.endsWith(DE_BASE) ? [chave, chave.slice(0, -DE_BASE.length)] : [chave];
}

/** Os títulos da coluna com o nome do time, os mesmos que a leitura da planilha aceita (shared/painel/src/leitura.ts). */
const E_O_TIME = /^(team|teamname|adversario|opponent|nomedotime)$/;
/** A coluna do time numa aba, pelos títulos dela; -1 = não tem. (Na Kill Timings, "Opponent" vem depois de "Team" e é um jogador.) */
export const colunaDoTime = (titulos: readonly string[]): number => titulos.findIndex((x) => E_O_TIME.test(chaveDoTitulo(x)));

// ---------------------------------------------------------------- o nome que o site mostra

/** O administrador troca em People, e a planilha não muda: tudo por dentro (contas, filtros, endereços, logos) segue com o nome dela. */
export type NomesTrocados = ReadonlyMap<string, string>;

/**
 * O nome de um time para mostrar: o que o administrador deu ou, sem ele, o da planilha. É a única regra do site: todo lugar que
 * escreve o nome de um time passa por aqui (nas telas, com `useTeamDisplayName`).
 */
export const getTeamDisplayName = (rawName: string, nomes: NomesTrocados): string => nomes.get(chaveDoTime(rawName)) ?? rawName;

/**
 * Os nomes de uma lista de escolher, pelo nome da planilha em minúsculas. Dois que apareceriam iguais (o mesmo time escrito de dois
 * jeitos na planilha, ou um time novo com o nome já dado a outro) levam o da planilha junto: são duas opções, e cada uma filtra a sua parte.
 */
export function nomesParaEscolher(rawNames: readonly string[], nomeDe: (rawName: string) => string): ReadonlyMap<string, string> {
  // (com maiúsculas diferentes, vale a primeira grafia da lista)
  const porChave = new Map<string, string>();
  for (const nome of rawNames) if (!porChave.has(nome.toLowerCase())) porChave.set(nome.toLowerCase(), nome);
  const vezes = new Map<string, number>();
  for (const nome of porChave.values()) vezes.set(nomeDe(nome), (vezes.get(nomeDe(nome)) ?? 0) + 1);
  return new Map([...porChave].map(([chave, nome]) => [chave, vezes.get(nomeDe(nome))! > 1 && nomeDe(nome) !== nome ? `${nomeDe(nome)} (${nome})` : nomeDe(nome)]));
}

// ---------------------------------------------------------------- as logos enviadas em People

/** Para que fundo a logo foi enviada. */
export const MODOS_DA_LOGO = ['claro', 'escuro'] as const;
export type ModoDaLogo = (typeof MODOS_DA_LOGO)[number];

/** O quadro de toda logo do site: cabe nele inteira, com pelo menos 3 pontos da imagem para cada um da tela. */
export const QUADRO_DA_LOGO = { largura: 144, altura: 108 } as const;
/** Uma logo pronta tem uns 6 KB; o PNG de um navegador que não faz WebP (Safari) chega a dez vezes isso. */
export const MAXIMO_DA_LOGO = 64 * 1024;
export const MAXIMO_DO_NOME_DO_TIME = 40;

/** As imagens enviadas de um time, prontas para o `src` ("data:..."). Pode ter uma só: ela vale para os dois modos. */
export type LogoEnviada = Partial<Record<ModoDaLogo, string>>;

export interface RespostaLogos {
  /** Muda quando muda alguma logo ou algum nome que esta conta vê; '' = nada enviado nem trocado. */
  versao: string;
  /** Pela chave do time (`chaveDoTime`), só dos times que aparecem nos dados desta conta. */
  logos: Record<string, LogoEnviada>;
  /** O nome para mostrar, pela chave do time, só dos times que aparecem nos dados desta conta. Sem nenhum trocado, não vem. */
  nomes?: Record<string, string>;
}

export interface TimeNaLista {
  chave: string;
  /** Como está escrito na planilha (o jeito mais usado). */
  nome: string;
  /** Aparece na planilha. false, sem ter sido adicionado à mão = ela tinha este nome quando a logo foi enviada, e não tem mais. */
  nosDados: boolean;
  /** Foi escrito à mão em People. */
  adicionado: boolean;
}

export interface RespostaTimes {
  times: TimeNaLista[];
}

export interface RespostaTimeNovo {
  chave: string;
}
