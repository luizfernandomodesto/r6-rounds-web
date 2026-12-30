import { chavesDaLogo, type LogoEnviada, NOMES_DOS_TIMES } from '../../../shared/times';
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

const LOGOS: ReadonlyMap<string, string> = new Map(Object.keys(NOMES_DOS_TIMES).map((time) => [time, `/times/${time}.webp`]));

/** A logo que vem com o site, pelo nome da planilha; o time de base usa a do principal ("DarkZero AC"). null = time sem logo conhecida. */
export function logoDoTime(nome: string): string | null {
  for (const chave of chavesDaLogo(nome)) if (LOGOS.has(chave)) return LOGOS.get(chave)!;
  return null;
}

export const ARQUIVOS_DE_TIME: readonly string[] = [...new Set(LOGOS.values()), LOGO_GENERICA];

/** As logos com tinta escura, que sumiriam no fundo escuro: têm outra versão (nome-escuro.webp). As outras servem nos dois. */
export const COM_VERSAO_ESCURA: ReadonlySet<string> = new Set(['5f', 'aelix', 'cag', 'dz', 'faze', 'fearx', 'g2', 'liquid', 'ol', 'scarz', 'secret', 'sr', 'wc'].map((n) => `/times/${n}.webp`));

export const logoNoTema = (logo: string, tema: Tema): string => (tema === 'escuro' && COM_VERSAO_ESCURA.has(logo) ? logo.replace('.webp', '-escuro.webp') : logo);

/** As enviadas em People que esta conta vê, pela chave do time (nucleo/logos.ts). */
export type Enviadas = ReadonlyMap<string, LogoEnviada>;

/** Para o fundo claro e para o escuro; `generica`: o time não tem logo nenhuma e fica com o escudo do jogo. */
export interface LogoNosDoisModos {
  claro: string;
  escuro: string;
  generica: boolean;
}

/** A logo de um time: a enviada (com uma só, vale para os dois modos), a que vem com o site ou o escudo do jogo. É a única regra de escolha do site. */
export function logoCompleta(nome: string, enviadas: Enviadas): LogoNosDoisModos {
  for (const chave of chavesDaLogo(nome)) {
    const { claro, escuro } = enviadas.get(chave) ?? {};
    const uma = claro ?? escuro;
    if (uma) return { claro: uma, escuro: escuro ?? uma, generica: false };
  }
  const doSite = logoDoTime(nome);
  const logo = doSite ?? LOGO_GENERICA;
  return { claro: logo, escuro: logoNoTema(logo, 'escuro'), generica: doSite === null };
}
