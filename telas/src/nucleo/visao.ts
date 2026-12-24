import { useMemo } from 'react';
import { estaAVista, type Item } from '../../../shared/visao';
import { CAMINHO_DA_TELA, DESTINOS, telaDoCaminho } from './destinos';
import { useSessao } from './sessao';

export interface Visao {
  /** Esta conta vê esta tela ou este quadrado? */
  ve: (item: Item) => boolean;
  /** Dá para abrir este endereço do site? Tela escondida não abre nem por link. */
  abre: (para: string) => boolean;
  /** O menu desta conta: cada destino com a primeira tela dele que ela vê. */
  menu: readonly { id: (typeof DESTINOS)[number]['id']; caminho: string }[];
}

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
    const abre = (para: string): boolean => {
      const tela = telaDoCaminho(para);
      return tela === null || ve(tela);
    };
    const menu = DESTINOS.flatMap(({ id, telas }) => {
      const tela = telas.find(ve);
      return tela ? [{ id, caminho: CAMINHO_DA_TELA[tela] }] : [];
    });
    return { ve, abre, menu };
  }, [chave]);
}
