export type Ponto = readonly [number, number];

/** Curva suave que passa pelos pontos sem ultrapassar o valor deles (monótona, Fritsch-Carlson). */
export function curva(pontos: readonly Ponto[]): string {
  const n = pontos.length;
  if (n < 2) return '';
  const dx: number[] = [];
  const dy: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pontos[i + 1]![0] - pontos[i]![0]);
    dy.push((pontos[i + 1]![1] - pontos[i]![1]) / dx[i]!);
  }
  const m: number[] = [dy[0]!];
  for (let i = 1; i < n - 1; i++) m.push(dy[i - 1]! * dy[i]! <= 0 ? 0 : (dy[i - 1]! + dy[i]!) / 2);
  m.push(dy[n - 2]!);
  for (let i = 0; i < n - 1; i++) {
    if (dy[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i]! / dy[i]!;
    const b = m[i + 1]! / dy[i]!;
    const h = Math.hypot(a, b);
    if (h > 3) {
      m[i] = (3 / h) * a * dy[i]!;
      m[i + 1] = (3 / h) * b * dy[i]!;
    }
  }
  const f = (x: number) => x.toFixed(1);
  let d = `M${f(pontos[0]![0])},${f(pontos[0]![1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i]! / 3;
    const [x0, y0] = pontos[i]!;
    const [x1, y1] = pontos[i + 1]!;
    d += `C${f(x0 + h)},${f(y0 + m[i]! * h)} ${f(x1 - h)},${f(y1 - m[i + 1]! * h)} ${f(x1)},${f(y1)}`;
  }
  return d;
}

/** Posição de cada ponto na largura de 0 a 1000. */
export const xDe = (i: number, n: number): number => (n === 1 ? 500 : (i / (n - 1)) * 1000);
