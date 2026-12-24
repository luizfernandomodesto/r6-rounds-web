import { filtros as F } from '../textos/filtros';
import type { Texto } from '../textos/tipos';

/** As escolhas de período, na ordem em que aparecem: nos filtros das telas e na coluna Date da busca de VODs. "" = tudo. */
export const PERIODOS = [
  { valor: '', nome: F.todoOPeriodo },
  { valor: '30', nome: F.ultimos30 },
  { valor: '7', nome: F.ultimos7 },
  { valor: 'datas', nome: F.outrasDatas },
] as const satisfies readonly { valor: string; nome: Texto }[];
