import { createContext, type ReactNode, useCallback, useContext, useMemo } from 'react';
import type { Remessa } from '../../../shared/contrato';
import type { Dados } from '../../../shared/painel/src/index.ts';
import { lerFiltros } from './filtros';
import { comMapas, type Corte, corteDoEndereco, mapasDeFora, mapasDosDados, mapasPedidos, passaNoCorte, soDosMapas, tabelasDosMapas, umMapaPorVez } from './pool';
import { navegar, useEndereco } from './rota';

interface Pool {
  /** Todos os mapas dos dados, de A a Z, com os de fora do pool. */
  mapas: readonly string[];
  /** Os que não estão no pool competitivo. */
  deFora: readonly string[];
  /** Os escolhidos um a um; vazio = o pool (ou todos). Na tela de um mapa por vez, sempre vazio. */
  escolhidos: readonly string[];
  /** Sem mapa escolhido: mostra todos, e não só o pool? */
  todos: boolean;
  /** Os mapas dos botões de Maps: o pool, e os de fora quando estão ligados ou abertos. */
  paraAbrir: readonly string[];
  /** false = nesta tela é um mapa por vez, e a lista não tem caixinhas. */
  varios: boolean;
  escolher: (mapas: readonly string[], todos: boolean) => void;
}

const Contexto = createContext<Pool>({ mapas: [], deFora: [], escolhidos: [], todos: false, paraAbrir: [], varios: true, escolher: () => undefined });

export const usePool = (): Pool => useContext(Contexto);

/** Entrega para a página só os mapas que o endereço pede: o pool competitivo, todos ou os escolhidos um a um. */
export function ComPool({ dados, tabelas, children }: { dados: Dados; tabelas: Remessa['tabelas']; children: (p: { dados: Dados; tabelas: Remessa['tabelas'] }) => ReactNode }) {
  const { caminho, busca } = useEndereco();
  const mapas = useMemo(() => mapasDosDados(dados), [dados]);
  const deFora = useMemo(() => mapasDeFora(dados), [dados]);
  const varios = !umMapaPorVez(caminho);
  // o corte em texto: os dados só são cortados de novo quando ele muda, não a cada filtro
  const corte = JSON.stringify(corteDoEndereco(caminho, busca, mapas));
  const cortados = useMemo(() => {
    const menos = soDosMapas(dados, passaNoCorte(JSON.parse(corte) as Corte));
    return { dados: menos, tabelas: tabelasDosMapas(tabelas, dados, menos) };
  }, [dados, tabelas, corte]);
  const escolher = useCallback((novos: readonly string[], todos: boolean) => navegar(caminho + comMapas(caminho, window.location.search, novos, todos), { trocar: true }), [caminho]);
  const valor = useMemo((): Pool => {
    const pedidos = mapasPedidos(busca);
    const pedido = (m: string) => pedidos.includes(m.toLowerCase());
    const todos = lerFiltros(busca).foraDoPool;
    return { mapas, deFora, varios, escolher, todos: todos || (!varios && deFora.some(pedido)), escolhidos: varios ? mapas.filter(pedido) : [], paraAbrir: mapas.filter((m) => todos || !deFora.includes(m) || pedido(m)) };
  }, [busca, mapas, deFora, varios, escolher]);
  return <Contexto.Provider value={valor}>{children(cortados)}</Contexto.Provider>;
}
