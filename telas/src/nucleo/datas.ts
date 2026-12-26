import { diaISO, formatarDia, lerDia } from '../../../shared/painel/src/index.ts';

/** "2031-01-05" -> "01/05/31", como a planilha mostra. Vazio ou errado -> "". */
export function mostrarData(iso: string): string {
  const dia = lerDia(iso);
  return dia === null ? '' : formatarDia(dia);
}

/**
 * O que a pessoa digitou na célula de data -> "2031-01-05". Aceita o jeito da planilha (mês/dia/ano, com ou sem o
 * século, com barra, traço ou ponto) e só os números ("010531": o teclado de números do iPhone não tem a barra).
 * Vazio -> "" (sem limite). O que não é data -> null.
 */
export function lerDataDigitada(texto: string): string | null {
  const limpo = texto.trim();
  if (limpo === '') return '';
  const partes = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(limpo) ?? /^(\d{2})(\d{2})(\d{2}|\d{4})$/.exec(limpo);
  if (!partes) return null;
  const dia = lerDia(`${partes[1]}/${partes[2]}/${partes[3]}`);
  return dia === null ? null : diaISO(dia);
}
