import { createContext, type ReactNode, useCallback, useContext, useMemo } from 'react';
import type { Remessa } from '../../../shared/contrato';
import type { Dados } from '../../../shared/painel/src/index.ts';
import { CAMINHOS, semBarraNoFim } from './destinos';
import { lerFiltros } from './filtros';
import { comMapas, type Corte, corteDoEndereco, mapasDeFora, mapasDosDados, mapasPedidos, passaNoCorte, soDosMapas, tabelasDosMapas } from './pool';
import { navegar, useEndereco } from './rota';
import { useVisao } from './visao';

interface Pool {
  /** Todos os mapas dos dados, de A a Z, com os de fora do pool. */
  mapas: readonly string[];
  /** Os que não estão no pool competitivo. */
  deFora: readonly string[];
  /** Os escolhidos um a um; vazio = o pool (ou todos). */
  escolhidos: readonly string[];
  /** Sem mapa escolhido: mostra todos, e não só o pool? */
  todos: boolean;
  /** Só dá para ver um mapa por vez: em Maps, com a tela que junta os mapas escondida para esta conta. */
  umSo: boolean;
  escolher: (mapas: readonly string[], todos: boolean) => void;
}

const Contexto = createContext<Pool>({ mapas: [], deFora: [], escolhidos: [], todos: false, umSo: false, escolher: () => undefined });

export const usePool = (): Pool => useContext(Contexto);

/** Entrega para a página só os mapas que o endereço pede: o pool competitivo, todos ou os escolhidos um a um. */
export function ComPool({ dados, tabelas, children }: { dados: Dados; tabelas: Remessa['tabelas']; children: (p: { dados: Dados; tabelas: Remessa['tabelas'] }) => ReactNode }) {
  const { caminho, busca } = useEndereco();
  const mapas = useMemo(() => mapasDosDados(dados), [dados]);
  const deFora = useMemo(() => mapasDeFora(dados), [dados]);
  const { abre } = useVisao();
  const umSo = semBarraNoFim(caminho) === CAMINHOS.mapas && !abre(CAMINHOS.todosOsMapas);
  // o corte em texto: os dados só são cortados de novo quando ele muda, não a cada filtro
  const corte = JSON.stringify(corteDoEndereco(caminho, busca, mapas));
  const cortados = useMemo(() => {
    const menos = soDosMapas(dados, passaNoCorte(JSON.parse(corte) as Corte));
    return { dados: menos, tabelas: tabelasDosMapas(tabelas, dados, menos) };
  }, [dados, tabelas, corte]);
  const escolher = useCallback((novos: readonly string[], todos: boolean) => navegar(caminho + comMapas(window.location.search, novos, todos), { trocar: true }), [caminho]);
  const valor = useMemo((): Pool => {
    const pedidos = mapasPedidos(busca);
    return { mapas, deFora, umSo, escolher, todos: lerFiltros(busca).foraDoPool, escolhidos: mapas.filter((m) => pedidos.includes(m.toLowerCase())) };
  }, [busca, mapas, deFora, umSo, escolher]);
  return <Contexto.Provider value={valor}>{children(cortados)}</Contexto.Provider>;
}
