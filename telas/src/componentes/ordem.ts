export type Sentido = 'ascending' | 'descending';

export interface Ordem {
  id: string;
  sentido: Sentido;
}

/** A ordem no endereço: "winrate.desc". */
export const escreverOrdem = (o: Ordem): string => `${o.id}.${o.sentido === 'descending' ? 'desc' : 'asc'}`;

/** A ordem escrita no endereço, se for de uma destas colunas. */
export function lerOrdem<P extends Ordem | null>(texto: string, colunas: readonly string[], padrao: P): Ordem | P {
  const [id = '', sentido] = texto.split('.');
  return colunas.includes(id) ? { id, sentido: sentido === 'desc' ? 'descending' : 'ascending' } : padrao;
}

/** Ordena pelo valor da coluna. Texto em ordem alfabética, número pelo tamanho; empate mantém a ordem que veio. */
export function ordenarLinhas<L>(linhas: readonly L[], valor: (l: L) => number | string, sentido: Sentido): L[] {
  const s = sentido === 'ascending' ? 1 : -1;
  return [...linhas].sort((a, b) => {
    const x = valor(a);
    const y = valor(b);
    return s * (typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y)) : x - y);
  });
}

/** O primeiro toque num título: texto de A a Z, número do maior para o menor. O segundo toque inverte. */
export function proximoSentido(atual: Ordem | null, id: string, texto: boolean): Sentido {
  if (atual?.id === id) return atual.sentido === 'ascending' ? 'descending' : 'ascending';
  return texto ? 'ascending' : 'descending';
}

/** Numa lista que começa sem coluna escolhida, o terceiro toque no mesmo título volta para a ordem do começo (null). */
export function proximaOrdem(atual: Ordem | null, id: string, texto: boolean): Ordem | null {
  const sentido = proximoSentido(atual, id, texto);
  return atual?.id === id && sentido === proximoSentido(null, id, texto) ? null : { id, sentido };
}
