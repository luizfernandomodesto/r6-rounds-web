/**
 * A arrumação dos quadrados de uma tela, escrita como o "grid-template-areas" do CSS: uma linha por vez, 12 letras, cada letra um
 * quadrado. Quando um quadrado não aparece para esta conta, os vizinhos ocupam o lugar dele, sem buraco.
 */
const COLUNAS = 12;

/** "hhhhkkkkkkkk" sem o k vira "hhhhhhhhhhhh"; sobrando mais de um, cada um cresce na mesma proporção. */
function esticar(letras: readonly string[]): string[] {
  const nomes = [...new Set(letras)];
  const total = letras.length;
  let feitas = 0;
  let ate = 0;
  return nomes.flatMap((nome) => {
    ate += letras.filter((l) => l === nome).length;
    const largura = Math.round((ate * COLUNAS) / total) - feitas;
    feitas += largura;
    return Array<string>(largura).fill(nome);
  });
}

const contem = (linha: readonly string[] | undefined, letras: readonly string[]): boolean => linha !== undefined && letras.every((l) => linha.includes(l));

/** O molde ("hhhhkkkkkkkk/hhhhgggggggg") só com as letras à vista. */
export function arrumar(molde: string, aVista: ReadonlySet<string>): string[] {
  const linhas = molde.split('/').map((l) => [...l].filter((letra) => aVista.has(letra)));
  // a linha em que só sobrou quem também está na de cima ou na de baixo sai: o quadrado alto fica com uma linha a menos
  for (let i = linhas.length - 1; i >= 0; i--) {
    const l = linhas[i]!;
    if (l.length === 0 || contem(linhas[i - 1], l) || contem(linhas[i + 1], l)) linhas.splice(i, 1);
  }
  // duas linhas seguidas que perderam alguém e cabem juntas viram uma só
  for (let i = linhas.length - 1; i > 0; i--) {
    const [cima, baixo] = [linhas[i - 1]!, linhas[i]!];
    const repete = (l: string[]) => l.some((letra) => linhas.some((outra) => outra !== l && outra.includes(letra)));
    if (cima.length + baixo.length <= COLUNAS && !repete(cima) && !repete(baixo)) linhas.splice(i - 1, 2, [...cima, ...baixo]);
  }
  return linhas.map((l) => (l.length === COLUNAS ? l : esticar(l)).join(' '));
}

/** Para o CSS: '"h h h k" "g g g g"'. */
export const paraOCss = (linhas: readonly string[]): string => linhas.map((l) => `"${l}"`).join(' ');
