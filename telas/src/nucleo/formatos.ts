import { arredondar } from '../../../shared/painel/src/valores.ts';
import type { Lingua } from '../textos/tipos';

/** Número com as casas pedidas, arredondado como a planilha, com vírgula em português. */
export function numero(x: number, casas: number, lingua: Lingua): string {
  const texto = arredondar(x, casas).toFixed(casas);
  return lingua === 'pt' ? texto.replace('.', ',') : texto;
}

/** 0.5714 -> "57%" (ou "57,1%" com 1 casa). */
export const porCento = (x: number, casas: number, lingua: Lingua): string => `${numero(x * 100, casas, lingua)}%`;

/** O sinal entre os dois números de um placar (7–5). É parte do placar, não texto. */
export const ENTRE_PLACARES = '\u2013';
export const placar = (a: number, b: number): string => `${a}${ENTRE_PLACARES}${b}`;
