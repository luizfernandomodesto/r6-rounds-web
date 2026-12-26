import { useSyncExternalStore } from 'react';

const CELULAR = '(max-width: 599px)';
const DE_CELULAR = window.matchMedia('(max-width: 899px)');
const MEDIA = window.matchMedia('(max-width: 1199px)');
/**
 * Onde a tabela de jogadores de uma strat ou de um bomb não cabe inteira: no celular em pé; num quadro de meia tela, também na tela média; e
 * numa das duas listas de bombs, que dividem um quadro, em quase todo computador.
 */
const consultas = {
  inteira: window.matchMedia(CELULAR),
  meia: window.matchMedia(`${CELULAR}, (min-width: 900px) and (max-width: 1199px)`),
  bombs: window.matchMedia(`${CELULAR}, (min-width: 900px) and (max-width: 1899px)`),
};
export type Quadro = keyof typeof consultas;

const assinar = (consulta: MediaQueryList) => (avisar: () => void) => {
  consulta.addEventListener('change', avisar);
  return () => consulta.removeEventListener('change', avisar);
};
const assinaturas = { inteira: assinar(consultas.inteira), meia: assinar(consultas.meia), bombs: assinar(consultas.bombs) };
const assinarCelular = assinar(DE_CELULAR);
const assinarMedia = assinar(MEDIA);

export function useTelaEstreita(qual: Quadro): boolean {
  return useSyncExternalStore(assinaturas[qual], () => consultas[qual].matches);
}

/** O desenho de celular: menu embaixo e filtros num botão (o mesmo corte do estilo). */
export const useNoCelular = (): boolean => useSyncExternalStore(assinarCelular, () => DE_CELULAR.matches);

/** A tela média e as menores: as tabelas largas perdem colunas (o mesmo corte do estilo). */
export const useTelaMedia = (): boolean => useSyncExternalStore(assinarMedia, () => MEDIA.matches);
