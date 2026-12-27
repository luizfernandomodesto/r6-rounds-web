import { useSyncExternalStore } from 'react';

const CELULAR = '(max-width: 599px)';
const DE_CELULAR = window.matchMedia('(max-width: 899px)');
const MEDIA = window.matchMedia('(max-width: 1199px)');
/** Onde a tabela de jogadores de uma strat ou de um bomb não cabe inteira: no celular em pé; em meia tela (uma das duas listas de bombs), também na média. */
const consultas = {
  inteira: window.matchMedia(CELULAR),
  meia: window.matchMedia(`${CELULAR}, (min-width: 900px) and (max-width: 1199px)`),
};
export type Quadro = keyof typeof consultas;
/** Onde o K/D cabe na lista de strats: com ataque e defesa na tela, cada lista tem metade dela. */
const cabeKd = { umLado: window.matchMedia('(min-width: 1120px)'), doisLados: window.matchMedia('(min-width: 1600px)') };

const assinar = (consulta: MediaQueryList) => (avisar: () => void) => {
  consulta.addEventListener('change', avisar);
  return () => consulta.removeEventListener('change', avisar);
};
const assinaturas = { inteira: assinar(consultas.inteira), meia: assinar(consultas.meia) };
const assinaturasDoKd = { umLado: assinar(cabeKd.umLado), doisLados: assinar(cabeKd.doisLados) };
const assinarCelular = assinar(DE_CELULAR);
const assinarMedia = assinar(MEDIA);

export function useTelaEstreita(qual: Quadro): boolean {
  return useSyncExternalStore(assinaturas[qual], () => consultas[qual].matches);
}

export const useCabeKd = (lados: keyof typeof cabeKd): boolean => useSyncExternalStore(assinaturasDoKd[lados], () => cabeKd[lados].matches);

/** O desenho de celular: menu embaixo e filtros num botão (o mesmo corte do estilo). */
export const useNoCelular = (): boolean => useSyncExternalStore(assinarCelular, () => DE_CELULAR.matches);

/** A tela média e as menores: as tabelas largas perdem colunas (o mesmo corte do estilo). */
export const useTelaMedia = (): boolean => useSyncExternalStore(assinarMedia, () => MEDIA.matches);
