export type Sentido = 'ascending' | 'descending';

export interface Ordem {
  id: string;
  sentido: Sentido;
}

/** A ordem no endereço: "winrate.desc". */
export const escreverOrdem = (o: Ordem): string => `${o.id}.${o.sentido === 'descending' ? 'desc' : 'asc'}`;

/** A ordem escrita no endereço, se for de uma destas colunas. */
export function lerOrdem(texto: string, colunas: readonly string[], padrao: Ordem): Ordem {
  const [id = '', sentido] = texto.split('.');
  return colunas.includes(id) ? { id, sentido: sentido === 'desc' ? 'descending' : 'ascending' } : padrao;
}

/** Ordena pelo valor da coluna. Texto em ordem alfabética, número pelo tamanho; empate mantém a ordem que veio, e o que não tem conta (null) fica no fim nos dois sentidos. */
export function ordenarLinhas<L>(linhas: readonly L[], valor: (l: L) => number | string | null, sentido: Sentido): L[] {
  const s = sentido === 'ascending' ? 1 : -1;
  return [...linhas].sort((a, b) => {
    const x = valor(a);
    const y = valor(b);
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return s * (typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y)) : x - y);
  });
}

/** O primeiro toque num título: texto de A a Z, número do maior para o menor. O segundo toque inverte. */
export function proximoSentido(atual: Ordem | null, id: string, texto: boolean): Sentido {
  if (atual?.id === id) return atual.sentido === 'ascending' ? 'descending' : 'ascending';
  return texto ? 'ascending' : 'descending';
}
