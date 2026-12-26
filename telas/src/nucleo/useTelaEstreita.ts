import { useSyncExternalStore } from 'react';

const CELULAR = '(max-width: 599px)';
const DE_CELULAR = window.matchMedia('(max-width: 899px)');
const MEDIA = window.matchMedia('(max-width: 1199px)');
/** Onde a tabela de jogadores de uma strat ou de um bomb não cabe inteira: no celular em pé e, num quadro de meia tela, também na tela média. */
const consultas = { inteira: window.matchMedia(CELULAR), meia: window.matchMedia(`${CELULAR}, (min-width: 900px) and (max-width: 1199px)`) };

const assinar = (consulta: MediaQueryList) => (avisar: () => void) => {
  consulta.addEventListener('change', avisar);
  return () => consulta.removeEventListener('change', avisar);
};
const assinaturas = { inteira: assinar(consultas.inteira), meia: assinar(consultas.meia) };
const assinarCelular = assinar(DE_CELULAR);
const assinarMedia = assinar(MEDIA);

export function useTelaEstreita(meia = false): boolean {
  const qual = meia ? 'meia' : 'inteira';
  return useSyncExternalStore(assinaturas[qual], () => consultas[qual].matches);
}

/** O desenho de celular: menu embaixo e filtros num botão (o mesmo corte do estilo). */
export const useNoCelular = (): boolean => useSyncExternalStore(assinarCelular, () => DE_CELULAR.matches);

/** A tela média e as menores: as tabelas largas perdem colunas (o mesmo corte do estilo). */
export const useTelaMedia = (): boolean => useSyncExternalStore(assinarMedia, () => MEDIA.matches);
