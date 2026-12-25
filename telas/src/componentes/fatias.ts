export interface Fatia {
  /** null: a volta inteira, que não é um arco. */
  caminho: string | null;
  /** Onde vai a porcentagem. */
  x: number;
  y: number;
  /** Fatia fina demais para o texto: ele vai do lado de fora da pizza. */
  fora: boolean;
  ancora: 'start' | 'middle' | 'end';
}

/** Menos que isto da volta, "7%" não cabe dentro da fatia. */
const FINA = 0.075;
/** Dois textos do lado de fora ficam pelo menos a esta distância, em partes da volta. */
const ENTRE_TEXTOS = 0.045;

/** As fatias de uma pizza com o centro em (0, 0), a partir de cima e no sentido do relógio; null para quem tem zero. */
export function fatias(valores: readonly number[], raio: number): (Fatia | null)[] {
  const total = valores.reduce((s, v) => s + v, 0);
  if (!total) return valores.map(() => null);
  const ponto = (parte: number, r: number): [number, number] => {
    const a = (parte - 0.25) * 2 * Math.PI;
    return [+(Math.cos(a) * r).toFixed(2), +(Math.sin(a) * r).toFixed(2)];
  };
  let antes = 0;
  let ultimoFora = -1;
  return valores.map((v) => {
    if (!v) return null;
    const parte = v / total;
    const [de, ate] = [antes, antes + parte];
    antes = ate;
    if (v === total) return { caminho: null, x: 0, y: 0, fora: false, ancora: 'middle' };
    const [x1, y1] = ponto(de, raio);
    const [x2, y2] = ponto(ate, raio);
    const caminho = `M0 0L${x1} ${y1}A${raio} ${raio} 0 ${parte > 0.5 ? 1 : 0} 1 ${x2} ${y2}Z`;
    const fora = parte < FINA;
    let meio = (de + ate) / 2;
    if (fora) {
      // finas vizinhas: o texto de uma não cai em cima do da outra
      if (ultimoFora >= 0) meio = Math.max(meio, ultimoFora + ENTRE_TEXTOS);
      ultimoFora = meio;
    }
    const [x, y] = ponto(meio, raio * (fora ? 1.12 : parte < 0.12 ? 0.74 : 0.64));
    return { caminho, x, y, fora, ancora: !fora || Math.abs(x) < raio * 0.2 ? 'middle' : x > 0 ? 'start' : 'end' };
  });
}
