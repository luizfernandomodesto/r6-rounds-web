export type Sentido = 'ascending' | 'descending';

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
export function proximoSentido(atual: { id: string; sentido: Sentido } | null, id: string, texto: boolean): Sentido {
  if (atual?.id === id) return atual.sentido === 'ascending' ? 'descending' : 'ascending';
  return texto ? 'ascending' : 'descending';
}
