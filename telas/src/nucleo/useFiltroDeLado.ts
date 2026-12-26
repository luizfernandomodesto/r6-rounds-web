import type { Lado } from '../../../shared/painel/src/index.ts';
import type { FiltroDeUma } from '../componentes/Filtros';
import { filtros as F } from '../textos/filtros';
import { inicio as I } from '../textos/inicio';
import { useT } from './lingua';
import { useFiltroDaPagina } from './useFiltros';

/** O lado que veio no endereço; qualquer outra coisa são os dois. */
export const lerLado = (texto: string): Lado | '' => (texto === 'atk' || texto === 'def' ? texto : '');

/** O lado escolhido (no endereço) e o filtro dele, igual em toda tela que tem: os três nomes à vista. */
export function useFiltroDeLado(): { lado: Lado | ''; extra: FiltroDeUma } {
  const t = useT();
  const [pedido, aoMudar] = useFiltroDaPagina('lado');
  const lado = lerLado(pedido);
  return {
    lado,
    extra: {
      id: 'lado',
      rotulo: t(F.lado),
      valor: lado,
      emFila: true,
      opcoes: [
        { valor: '', nome: t(F.todosOsLados) },
        { valor: 'atk', nome: t(I.ataque) },
        { valor: 'def', nome: t(I.defesa) },
      ],
      aoMudar,
    },
  };
}
