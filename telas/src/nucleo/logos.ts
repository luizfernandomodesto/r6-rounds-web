import { createContext, useContext } from 'react';
import type { Enviadas } from '../componentes/times';

/**
 * As logos enviadas em People, que `ComDados` baixa junto com os números e mantém em dia. Como os números, só na memória. Quem desenha
 * uma logo pede `logoCompleta(nome, enviadas)`.
 */
interface Logos {
  enviadas: Enviadas;
  /** Depois de trocar uma: devolve as novas, já na tela; null = não deu para baixar. */
  recarregar: () => Promise<Enviadas | null>;
}

const Contexto = createContext<Logos | null>(null);
export const ComLogos = Contexto.Provider;

export function useLogos(): Logos {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useLogos fora de ComDados');
  return valor;
}
