/** Um filtro com mais de uma opção marcada, como fica no endereço: os valores separados por vírgula. "" = nenhuma, que é o mesmo que todas. */

const mesma = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

export const marcadasEm = (valor: string): string[] =>
  valor
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

export const estaMarcada = (valor: string, opcao: string): boolean => marcadasEm(valor).some((m) => mesma(m, opcao));

/** Marca ou desmarca uma opção. As marcadas ficam sempre na ordem da lista. */
export const comOuSem = (valor: string, opcao: string, lista: readonly string[]): string =>
  lista.filter((v) => (mesma(v, opcao) ? !estaMarcada(valor, v) : estaMarcada(valor, v))).join(',');
