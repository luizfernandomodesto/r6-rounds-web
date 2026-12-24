import { useCallback, useMemo } from 'react';
import { escreverFiltros, type FiltrosComuns, lerFiltros, SEM_FILTRO, temFiltro } from './filtros';
import { navegar, useEndereco } from './rota';

export interface FiltrosDaPagina {
  filtros: FiltrosComuns;
  mudar: (parte: Partial<FiltrosComuns>) => void;
  limpar: () => void;
  tem: boolean;
}

/** Os filtros comuns, lidos do endereço. Mudou um, muda o endereço (sem criar entrada no histórico) e a página refaz as contas. */
export function useFiltrosComuns(): FiltrosDaPagina {
  const { caminho, busca } = useEndereco();
  const filtros = useMemo(() => lerFiltros(busca), [busca]);
  const mudar = useCallback(
    (parte: Partial<FiltrosComuns>) => navegar(caminho + escreverFiltros({ ...lerFiltros(window.location.search), ...parte }, window.location.search), { trocar: true }),
    [caminho],
  );
  const limpar = useCallback(() => navegar(caminho + escreverFiltros(SEM_FILTRO, window.location.search), { trocar: true }), [caminho]);
  return { filtros, mudar, limpar, tem: temFiltro(filtros) };
}

/**
 * Um filtro próprio de uma página (mapa, lado, bomb...): fica no endereço com o nome dado e não passa para as outras abas.
 * "" = sem escolha (o nome some do endereço).
 */
export function useFiltroDaPagina(nome: string): [string, (valor: string) => void] {
  const { caminho, busca } = useEndereco();
  const valor = useMemo(() => new URLSearchParams(busca).get(nome) ?? '', [busca, nome]);
  const mudar = useCallback(
    (novo: string) => {
      const p = new URLSearchParams(window.location.search);
      if (novo) p.set(nome, novo);
      else p.delete(nome);
      const texto = p.toString();
      navegar(caminho + (texto ? `?${texto}` : ''), { trocar: true });
    },
    [caminho, nome],
  );
  return [valor, mudar];
}
