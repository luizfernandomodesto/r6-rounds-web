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

/**
 * A logo de um time, a única regra de escolha do site. Em cada modo: a enviada para ele; sem ela, a que vem com o site; sem nenhuma das
 * duas, a enviada do outro modo. O time de base sem nada usa a do principal, e quem não tem logo nenhuma fica com o escudo do jogo.
 */
export function logoCompleta(nome: string, enviadas: Enviadas): LogoNosDoisModos {
  for (const chave of chavesDaLogo(nome)) {
    const { claro, escuro } = enviadas.get(chave) ?? {};
    const doSite = LOGOS.get(chave);
    const noClaro = claro ?? doSite ?? escuro;
    const noEscuro = escuro ?? (doSite && logoNoTema(doSite, 'escuro')) ?? claro;
    if (noClaro && noEscuro) return { claro: noClaro, escuro: noEscuro, generica: false };
  }
  return { claro: LOGO_GENERICA, escuro: LOGO_GENERICA, generica: true };
}
