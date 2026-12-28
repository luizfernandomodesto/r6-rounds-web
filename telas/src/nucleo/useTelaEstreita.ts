import { useSyncExternalStore } from 'react';

const DE_CELULAR = window.matchMedia('(max-width: 899px)');
/** Onde o K/D cabe na lista de strats: com ataque e defesa na tela, cada lista tem metade dela. */
const cabeKd = { umLado: window.matchMedia('(min-width: 1120px)'), doisLados: window.matchMedia('(min-width: 1600px)') };

const assinar = (consulta: MediaQueryList) => (avisar: () => void) => {
  consulta.addEventListener('change', avisar);
  return () => consulta.removeEventListener('change', avisar);
};
const assinaturasDoKd = { umLado: assinar(cabeKd.umLado), doisLados: assinar(cabeKd.doisLados) };
const assinarCelular = assinar(DE_CELULAR);

export const useCabeKd = (lados: keyof typeof cabeKd): boolean => useSyncExternalStore(assinaturasDoKd[lados], () => cabeKd[lados].matches);

/** O desenho de celular: menu embaixo e filtros num botão (o mesmo corte do estilo). */
export const useNoCelular = (): boolean => useSyncExternalStore(assinarCelular, () => DE_CELULAR.matches);
