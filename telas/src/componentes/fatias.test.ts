import { describe, expect, it } from 'vitest';
import { fatias } from './fatias';

/** A parte da volta de uma fatia, lida de volta do desenho dela. */
function parteDesenhada(caminho: string): number {
  const [, x1, y1, grande, x2, y2] = /^M0 0L(\S+) (\S+)A100 100 0 ([01]) 1 (\S+) (\S+)Z$/.exec(caminho)!.map(Number);
  const volta = (Math.atan2(y2!, x2!) - Math.atan2(y1!, x1!)) / (2 * Math.PI);
  const parte = volta < 0 ? volta + 1 : volta;
  expect(parte > 0.5 ? 1 : 0).toBe(grande);
  return parte;
}

describe('as fatias da pizza', () => {
  it('cada uma do tamanho da parte dela, uma depois da outra, a partir de cima', () => {
    const valores = [293, 315, 236, 346, 278];
    const feitas = fatias(valores, 100);
    feitas.forEach((f, i) => expect(parteDesenhada(f!.caminho!)).toBeCloseTo(valores[i]! / 1468, 3));
    expect(feitas[0]!.caminho).toMatch(/^M0 0L0 -100A/);
    for (let i = 1; i < 5; i++) expect(feitas[i]!.caminho!.slice(5).split('A')[0]).toBe(feitas[i - 1]!.caminho!.split(' 1 ')[1]!.replace('Z', ''));
    expect(feitas.every((f) => !f!.fora && Math.hypot(f!.x, f!.y) < 80)).toBe(true);
  });

  it('mais da metade usa o arco grande; quem tem zero não tem fatia; uma pessoa só é a volta inteira', () => {
    expect(parteDesenhada(fatias([3, 1], 100)[0]!.caminho!)).toBeCloseTo(0.75, 3);
    expect(fatias([0, 4, 0], 100)).toEqual([null, { caminho: null, x: 0, y: 0, fora: false, ancora: 'middle' }, null]);
    expect(fatias([0, 0], 100)).toEqual([null, null]);
  });

  it('fatia fina: a porcentagem vai para fora, e as de finas vizinhas não se encostam', () => {
    const feitas = fatias([50, 1, 1, 1, 47], 100);
    const finas = feitas.slice(1, 4).map((f) => f!);
    expect(finas.every((f) => f.fora && Math.hypot(f.x, f.y) > 105)).toBe(true);
    for (const i of [0, 1]) expect(Math.hypot(finas[i]!.x - finas[i + 1]!.x, finas[i]!.y - finas[i + 1]!.y)).toBeGreaterThan(24);
    expect([feitas[0]!.fora, feitas[4]!.fora]).toEqual([false, false]);
  });
});
