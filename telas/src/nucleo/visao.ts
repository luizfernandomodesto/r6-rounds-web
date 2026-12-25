import { useMemo } from 'react';
import { estaAVista, type Item, type Parte, partesAVista, TELAS } from '../../../shared/visao';
import { CAMINHO_DA_TELA, DESTINOS, telaDoCaminho, TODOS_OS_JOGADORES } from './destinos';
import { useSessao } from './sessao';

export interface Visao {
  /** Esta conta vê esta tela ou este quadrado? */
  ve: (item: Item) => boolean;
  /** O servidor manda este pedaço da planilha para esta conta? */
  recebe: (parte: Parte) => boolean;
  /** Dá para abrir este endereço do site? Tela escondida não abre nem por link, nem o endereço de um jogador sem quadrado de um jogador só. */
  abre: (para: string) => boolean;
  /** O menu desta conta: cada destino com a primeira tela dele que ela vê. */
  menu: readonly { id: (typeof DESTINOS)[number]['id']; caminho: string }[];
}

/** Os três gráficos de pizza do primeiro duelo. */
export const PIZZAS: readonly Item[] = ['jogadores.duelosDoTime', 'jogadores.opkDeCada', 'jogadores.opdDeCada'];

/** Os quadrados da tela dos jogadores que são do time inteiro (a opção "All"). */
export const DO_TIME: readonly Item[] = ['jogadores.todos', ...PIZZAS, 'jogadores.ultimoVivo'];

/** E os que são de um jogador por vez: todos os outros. */
export const DE_UM_JOGADOR: readonly Item[] = TELAS.get('jogadores')!.filter((q) => !DO_TIME.includes(q));

/**
 * O que esta conta vê, pelo que o servidor disse. A tela só esconde: quem garante é o servidor, que não manda os dados do que
 * está escondido.
 */
export function useVisao(): Visao {
  const { sessao } = useSessao();
  const lista = sessao.fase === 'dentro' ? sessao.eu.escondidos : null;
  const chave = lista?.join() ?? '';
  return useMemo(() => {
    const escondidos = new Set(chave ? chave.split(',') : []);
    const ve = (item: Item): boolean => estaAVista(escondidos, item);
    const partes = partesAVista(escondidos);
    const abre = (para: string): boolean => {
      const tela = telaDoCaminho(para);
      const jogador = tela === 'jogadores' ? /[?&]jogador=([^&#]+)/.exec(para)?.[1] : undefined;
      if (jogador === TODOS_OS_JOGADORES) return DO_TIME.some(ve);
      if (jogador) return DE_UM_JOGADOR.some(ve);
      return tela === null || ve(tela);
    };
    const menu = DESTINOS.flatMap(({ id, telas }) => {
      const tela = telas.find(ve);
      return tela ? [{ id, caminho: CAMINHO_DA_TELA[tela] }] : [];
    });
    return { ve, recebe: (parte) => partes.has(parte), abre, menu };
  }, [chave]);
}
