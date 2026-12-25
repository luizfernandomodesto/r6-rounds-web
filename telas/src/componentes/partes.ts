import { porCento } from '../nucleo/formatos';
import type { Lingua } from '../textos/tipos';

/** O que o balão de uma parte diz: o nome e a porcentagem dela. */
export const textoDaParte = (nome: string, parte: number, casas: number, lingua: Lingua): string => `${nome}: ${porCento(parte, casas, lingua)}`;

/**
 * Qual parte de um anel está embaixo de um ponto. `x` e `y` vão do centro até o ponto, na medida do desenho; as partes começam em
 * cima e seguem o relógio. Fora da faixa colorida (com uma folga para o mouse), nenhuma. A conta é pelo ângulo porque os navegadores
 * não concordam sobre onde um círculo tracejado recebe o mouse.
 */
export function parteNoPonto(valores: readonly number[], x: number, y: number, raio: number, espessura: number): number {
  const FOLGA = 6;
  const total = valores.reduce((s, v) => s + v, 0);
  if (!total || Math.abs(Math.hypot(x, y) - raio) > espessura / 2 + FOLGA) return -1;
  const volta = 2 * Math.PI;
  const ate = (((Math.atan2(x, -y) + volta) % volta) / volta) * total;
  let soma = 0;
  return valores.findIndex((v) => v > 0 && ate < (soma += v));
}
