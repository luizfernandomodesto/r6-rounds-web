/**
 * Os dados que uma página em Next.js leva dentro dela, para o navegador continuar de onde o servidor parou: o mesmo que monta a tela,
 * em JSON. É daqui que se lê, e não do HTML: não há classe de CSS no caminho.
 */

const PEDACO = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;

/** O texto inteiro que a página leva, com os pedaços juntos. '' = a página não leva nada (mudou de jeito, ou é outra página). */
export const dadosDaPagina = (html: string): string => [...html.matchAll(PEDACO)].map((m) => JSON.parse(m[1]!) as string).join('');

/**
 * As linhas ("1a:{...}"), cada uma com o seu nome. Um texto comprido vem com o tamanho em bytes ("1b:T4f2,...") e pode ter quebra de
 * linha dentro; o que não é JSON (os arquivos de código que a página pede) fica de fora.
 */
function linhasDe(dados: string): Map<string, unknown> {
  const bytes = new TextEncoder().encode(dados);
  const ler = new TextDecoder();
  const linhas = new Map<string, unknown>();
  let i = 0;
  while (i < bytes.length) {
    const doisPontos = bytes.indexOf(0x3a, i);
    if (doisPontos < 0) break;
    const nome = ler.decode(bytes.subarray(i, doisPontos)).trim();
    i = doisPontos + 1;
    if (bytes[i] === 0x54) {
      const virgula = bytes.indexOf(0x2c, i);
      const tamanho = Number.parseInt(ler.decode(bytes.subarray(i + 1, virgula)), 16);
      if (virgula < 0 || !Number.isInteger(tamanho)) break;
      linhas.set(nome, ler.decode(bytes.subarray(virgula + 1, virgula + 1 + tamanho)));
      i = virgula + 1 + tamanho;
      continue;
    }
    const fim = bytes.indexOf(0x0a, i);
    const texto = ler.decode(bytes.subarray(i, fim < 0 ? bytes.length : fim));
    i = fim < 0 ? bytes.length : fim + 1;
    try {
      linhas.set(nome, JSON.parse(texto));
    } catch {
      // "I[...]", "HL[...]": não são dados
    }
  }
  return linhas;
}

/** Um elemento da tela: a chave que o site deu a ele (o id do mapa, o passo do veto) e o que há dentro. */
export interface Elemento {
  tipo: string;
  chave: string | null;
  props: Record<string, unknown>;
  filhos: No[];
}
export type No = Elemento | string;
export const ehElemento = (no: No): no is Elemento => typeof no !== 'string';

/** O fundo do poço: a página de verdade tem umas 30 camadas. */
const FUNDO = 400;

/** A árvore da página, com cada "$L1e" trocado pela linha dele. */
export function arvoreDaPagina(html: string): No[] {
  const linhas = linhasDe(dadosDaPagina(html));
  const abrir = (valor: unknown, abertas: readonly string[]): No[] => {
    if (abertas.length > FUNDO) return [];
    if (typeof valor === 'number') return [String(valor)];
    if (typeof valor === 'string') {
      const nome = /^\$L?([0-9a-f]+)$/.exec(valor)?.[1];
      if (nome !== undefined) return linhas.has(nome) && !abertas.includes(nome) ? abrir(linhas.get(nome), [...abertas, nome]) : [];
      if (valor.startsWith('$$')) return [valor.slice(1)];
      return valor === '' || valor.startsWith('$') ? [] : [valor];
    }
    if (!Array.isArray(valor)) return [];
    if (valor[0] !== '$' || valor.length < 4) return valor.flatMap((v) => abrir(v, abertas));
    const props = (typeof valor[3] === 'object' && valor[3] !== null ? valor[3] : {}) as Record<string, unknown>;
    return [{ tipo: String(valor[1]), chave: valor[2] === null ? null : String(valor[2]), props, filhos: abrir(props['children'], abertas) }];
  };
  const raiz = linhas.get('0') as { f?: unknown } | undefined;
  // (a primeira linha diz que pedaço vai em cada lugar da página: os elementos estão em algum ponto dela)
  const elementos = (valor: unknown, camada = 0): No[] => {
    if (camada > FUNDO || typeof valor !== 'object' || valor === null) return typeof valor === 'string' && valor.startsWith('$L') ? abrir(valor, []) : [];
    if (Array.isArray(valor)) return valor[0] === '$' && valor.length >= 4 ? abrir(valor, []) : valor.flatMap((v) => elementos(v, camada + 1));
    return Object.values(valor).flatMap((v) => elementos(v, camada + 1));
  };
  return elementos(raiz?.f);
}

/** Todos os elementos, de cima para baixo. */
export function* todosOs(nos: readonly No[]): Generator<Elemento> {
  for (const no of nos) {
    if (!ehElemento(no)) continue;
    yield no;
    yield* todosOs(no.filhos);
  }
}

/** Os textos de um pedaço, na ordem em que se leem e como foram escritos. Os só de espaço ficam de fora. */
export const textosDe = (nos: readonly No[]): string[] => nos.flatMap((no) => (ehElemento(no) ? textosDe(no.filhos) : [no])).filter((t) => t.trim() !== '');

/** O valor que vem depois de cada `"nome":` nos dados da página. */
export function valoresDe(dados: string, nome: string): unknown[] {
  const achados: unknown[] = [];
  const marca = `"${nome}":`;
  for (let i = dados.indexOf(marca); i >= 0; i = dados.indexOf(marca, i + 1)) {
    const inicio = i + marca.length;
    if (dados[inicio] !== '[' && dados[inicio] !== '{') continue;
    const fim = fimDoValor(dados, inicio);
    if (fim === null) continue;
    try {
      achados.push(JSON.parse(dados.slice(inicio, fim)));
    } catch {
      // um pedaço parecido no meio de um texto
    }
  }
  return achados;
}

function fimDoValor(texto: string, inicio: number): number | null {
  let aberto = 0;
  let emTexto = false;
  for (let i = inicio; i < texto.length; i++) {
    const c = texto[i];
    if (emTexto) {
      if (c === '\\') i++;
      else if (c === '"') emTexto = false;
    } else if (c === '"') emTexto = true;
    else if (c === '[' || c === '{') aberto++;
    else if ((c === ']' || c === '}') && --aberto === 0) return i + 1;
  }
  return null;
}
