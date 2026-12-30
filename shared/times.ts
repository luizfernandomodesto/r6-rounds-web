/**
 * Os times adversários pelo nome da planilha. É uma regra só para as telas e para o servidor: "Cloud9", "cloud 9" e "C9" são o mesmo
 * time, e a logo enviada em People (servidor/logos.ts) fica presa a esta chave.
 */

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
  /** Muda quando muda alguma logo que esta conta vê; '' = nenhuma enviada. */
  versao: string;
  /** Pela chave do time (`chaveDoTime`), só dos times que aparecem nos dados desta conta. */
  logos: Record<string, LogoEnviada>;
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
