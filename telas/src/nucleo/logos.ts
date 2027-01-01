import { createContext, useCallback, useContext } from 'react';
import { getTeamDisplayName, type NomesTrocados } from '../../../shared/times';
import type { Enviadas } from '../componentes/times';
import type { ErroDaApi } from './api';

/**
 * As logos enviadas e os nomes de time trocados em People, que `ComDados` baixa junto com os números e mantém em dia. Como os números, só na memória. Quem desenha
 * uma logo pede `logoCompleta(nome, enviadas)`; quem escreve o nome de um time usa `useTeamDisplayName`.
 */
interface Logos {
  enviadas: Enviadas;
  /** O nome que aparece no lugar do da planilha, pela chave do time. */
  nomes: NomesTrocados;
  /** Já chegaram uma vez: antes disso, `enviadas` vazio não quer dizer que nenhum time tem. */
  prontas: boolean;
  /** Por que não vieram da última vez. */
  falha: ErroDaApi | null;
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

/** O nome de um time para mostrar (shared/times.ts). O da planilha continua nos filtros, nos endereços e nas contas. */
export function useTeamDisplayName(): (rawName: string) => string {
  const { nomes } = useLogos();
  return useCallback((rawName) => getTeamDisplayName(rawName, nomes), [nomes]);
}
