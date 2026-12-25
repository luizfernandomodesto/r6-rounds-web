import { useSyncExternalStore } from 'react';

/** Celular em pé: a tabela de jogadores de uma strat ou de um bomb não cabe inteira na largura. */
const consulta = window.matchMedia('(max-width: 559px)');
const assinar = (avisar: () => void) => {
  consulta.addEventListener('change', avisar);
  return () => consulta.removeEventListener('change', avisar);
};

export const useTelaEstreita = (): boolean => useSyncExternalStore(assinar, () => consulta.matches);
