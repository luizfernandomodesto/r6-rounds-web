import type { Tema } from '../nucleo/tema';

/** Os outros times da NAL, com o nome que a planilha usa e a logo em telas/public/times ("Packer" joga a liga como For Fun). */
export const TIMES_DA_LIGA: readonly { nome: string; logo: string }[] = [
  { nome: 'M80', logo: '/times/m80.webp' },
  { nome: 'SSG', logo: '/times/ssg.webp' },
  { nome: 'Shopify', logo: '/times/sr.webp' },
  { nome: 'Wildcard', logo: '/times/wc.webp' },
  { nome: 'Cloud9', logo: '/times/c9.webp' },
  { nome: 'Five Fears', logo: '/times/5f.webp' },
  { nome: 'DarkZero', logo: '/times/dz.webp' },
  { nome: 'Packer', logo: '/times/packer.webp' },
  { nome: 'Outlast', logo: '/times/ol.webp' },
];

/** O escudo que o Rainbow Six dá aos times pouco conhecidos. */
export const LOGO_GENERICA = '/times/generica.webp';

/** Cada logo e os nomes que levam a ela, sem espaço, ponto nem maiúscula. */
const NOMES: Readonly<Record<string, readonly string[]>> = {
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
const LOGOS: ReadonlyMap<string, string> = new Map(Object.entries(NOMES).flatMap(([arquivo, nomes]) => nomes.map((n) => [n, `/times/${arquivo}.webp`] as const)));

/** A logo do time pelo nome da planilha; o time de base usa a do principal ("DarkZero AC"). null = time sem logo conhecida. */
export function logoDoTime(nome: string): string | null {
  const palavras = nome.trim().toLowerCase().split(/\s+/);
  const junto = (p: readonly string[]) => p.join('').replace(/[^a-z0-9]/g, '');
  const base = /^(ac|acad|academy)$/.test(palavras.at(-1)!) ? palavras.slice(0, -1) : palavras;
  return LOGOS.get(junto(palavras)) ?? LOGOS.get(junto(base)) ?? null;
}

export const ARQUIVOS_DE_TIME: readonly string[] = [...new Set(LOGOS.values()), LOGO_GENERICA];

/** As logos com tinta escura, que sumiriam no fundo escuro: têm outra versão (nome-escuro.webp). As outras servem nos dois. */
export const COM_VERSAO_ESCURA: ReadonlySet<string> = new Set(['5f', 'aelix', 'cag', 'dz', 'faze', 'fearx', 'g2', 'liquid', 'ol', 'scarz', 'secret', 'sr', 'wc'].map((n) => `/times/${n}.webp`));

export const logoNoTema = (logo: string, tema: Tema): string => (tema === 'escuro' && COM_VERSAO_ESCURA.has(logo) ? logo.replace('.webp', '-escuro.webp') : logo);
