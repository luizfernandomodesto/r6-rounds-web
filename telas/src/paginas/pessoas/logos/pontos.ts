/** As contas em cima dos pontos de uma imagem: achar a sobra em volta e o fundo chapado, e tirá-lo. Sem navegador, para dar para testar. */

/** O mesmo formato do ImageData: quatro números por ponto (vermelho, verde, azul, opacidade). */
export interface Pontos {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}
export interface Caixa {
  x: number;
  y: number;
  largura: number;
  altura: number;
}
type Cor = readonly [number, number, number];

/** Abaixo disto o ponto não aparece. */
const INVISIVEL = 8;
/** Até onde um ponto ainda é o fundo: o JPG suja as cores em volta do desenho. */
const TOLERANCIA = 26;
/** Quantos pontos, no máximo, leva a passagem do fundo para o desenho. */
const LARGURA_DA_DIVISA = 4;

const distancia = (d: Uint8ClampedArray, i: number, [r, g, b]: Cor): number => Math.max(Math.abs(d[i]! - r), Math.abs(d[i + 1]! - g), Math.abs(d[i + 2]! - b));

/** O menor retângulo com tudo o que aparece; null = a imagem é toda transparente. */
export function oQueAparece({ width, height, data }: Pontos): Caixa | null {
  let [x0, y0, x1, y1] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3]! <= INVISIVEL) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, largura: x1 - x0 + 1, altura: y1 - y0 + 1 };
}

/** A posição de cada ponto da beirada. */
function beirada(width: number, height: number): number[] {
  const pontos: number[] = [];
  for (let x = 0; x < width; x++) pontos.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) pontos.push(y * width, y * width + width - 1);
  return pontos;
}

/** A cor do fundo, quando a beirada é (quase) toda opaca e da mesma cor; null = fundo transparente, foto ou desenho até a beirada. */
export function fundoChapado({ width, height, data }: Pontos): Cor | null {
  const borda = beirada(width, height);
  if (borda.some((p) => data[p * 4 + 3]! < 250)) return null;
  const doMeio = (canal: number): number => borda.map((p) => data[p * 4 + canal]!).sort((a, b) => a - b)[borda.length >> 1]!;
  const cor: Cor = [doMeio(0), doMeio(1), doMeio(2)];
  const iguais = borda.filter((p) => distancia(data, p * 4, cor) <= TOLERANCIA).length;
  return iguais >= borda.length * 0.9 ? cor : null;
}

/**
 * A imagem sem o fundo. Só sai o que está ligado à beirada: o branco de dentro do desenho fica, porque pode ser parte dele. Na divisa, o
 * ponto que era metade desenho e metade fundo vira meio transparente, sem o contorno claro que apareceria em cima do escuro.
 * null = quase nada sobraria, então aquilo não era só fundo.
 */
export function semFundo({ width, height, data }: Pontos, cor: Cor): Uint8ClampedArray<ArrayBuffer> | null {
  const saiu = new Uint8Array(width * height);
  const fila: number[] = [];
  const visitar = (p: number): void => {
    if (saiu[p] || distancia(data, p * 4, cor) > TOLERANCIA) return;
    saiu[p] = 1;
    fila.push(p);
  };
  beirada(width, height).forEach(visitar);
  for (let p = fila.pop(); p !== undefined; p = fila.pop()) {
    const x = p % width;
    if (x > 0) visitar(p - 1);
    if (x < width - 1) visitar(p + 1);
    if (p >= width) visitar(p - width);
    if (p < width * (height - 1)) visitar(p + width);
  }
  const longe = (p: number): number => distancia(data, p * 4, cor);
  const emVolta = (p: number): number[] => {
    const [px, py] = [p % width, Math.floor(p / width)];
    const vizinhos: number[] = [];
    for (let y = Math.max(0, py - 1); y <= Math.min(height - 1, py + 1); y++) {
      for (let x = Math.max(0, px - 1); x <= Math.min(width - 1, px + 1); x++) if (x !== px || y !== py) vizinhos.push(y * width + x);
    }
    return vizinhos;
  };
  /** Subindo do fundo para o desenho, a cor cheia onde a subida acaba. */
  const corCheia = (p: number): number => {
    let topo = longe(p);
    for (let passo = 0, aqui = p; passo < LARGURA_DA_DIVISA; passo++) {
      const alto = emVolta(aqui).reduce((m, q) => (longe(q) > longe(m) ? q : m), aqui);
      if (longe(alto) < topo * 1.04) break;
      [aqui, topo] = [alto, longe(alto)];
    }
    return topo;
  };

  const novo = new Uint8ClampedArray(data);
  const visto = saiu.slice();
  let ficaram = 0;
  let divisa: number[] = [];
  for (let p = 0; p < saiu.length; p++) {
    if (saiu[p]) novo[p * 4 + 3] = 0;
    else {
      ficaram++;
      if (emVolta(p).some((q) => saiu[q])) divisa.push(p);
    }
  }
  for (let passo = 0; passo < LARGURA_DA_DIVISA; passo++) {
    for (const p of divisa) visto[p] = 1;
    const seguinte = new Set<number>();
    for (const p of divisa) {
      const daqui = longe(p);
      const parte = daqui / corCheia(p);
      // (a cor do fundo que ficou é do desenho: está presa dentro dele)
      if (daqui <= TOLERANCIA || parte > 0.96) continue;
      for (let c = 0; c < 3; c++) novo[p * 4 + c] = (data[p * 4 + c]! - (1 - parte) * cor[c]!) / parte;
      novo[p * 4 + 3] = data[p * 4 + 3]! * parte;
      // a divisa borrada continua enquanto a cor sobe; quando ela desce, já é o outro lado do traço
      for (const q of emVolta(p)) if (!visto[q] && longe(q) > daqui) seguinte.add(q);
    }
    divisa = [...seguinte];
  }
  return ficaram >= saiu.length * 0.01 ? novo : null;
}
