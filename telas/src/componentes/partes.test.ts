import { describe, expect, it } from 'vitest';
import { parteNoPonto, textoDaParte } from './partes';

describe('parte de uma barra ou de um anel', () => {
  it('diz o nome e a porcentagem', () => {
    expect(textoDaParte('Win', 21 / 36, 1, 'en')).toBe('Win: 58.3%');
    expect(textoDaParte('Vitória', 21 / 36, 1, 'pt')).toBe('Vitória: 58,3%');
    expect(textoDaParte('Draw', 0.125, 0, 'en')).toBe('Draw: 13%');
  });

  it('acha a parte do anel pelo ângulo, começando em cima e seguindo o relógio', () => {
    const em = (graus: number, valores = [50, 25, 25], r = 100) => parteNoPonto(valores, r * Math.sin((graus * Math.PI) / 180), -r * Math.cos((graus * Math.PI) / 180), 100, 16);
    expect([1, 90, 179].map((g) => em(g))).toEqual([0, 0, 0]);
    expect([181, 269].map((g) => em(g))).toEqual([1, 1]);
    expect([271, 359].map((g) => em(g))).toEqual([2, 2]);
    // a parte vazia nunca responde, nem a que ocupa o anel inteiro some
    expect(em(10, [0, 1, 1])).toBe(1);
    expect(em(300, [0, 3, 0])).toBe(1);
  });

  it('não responde no meio, por fora nem sem dados', () => {
    const v = [1, 1, 1];
    expect(parteNoPonto(v, 0, 0, 100, 16)).toBe(-1);
    expect(parteNoPonto(v, 0, -80, 100, 16)).toBe(-1);
    expect(parteNoPonto(v, 0, -120, 100, 16)).toBe(-1);
    expect(parteNoPonto(v, 0, -88, 100, 16)).toBe(0);
    expect(parteNoPonto([0, 0, 0], 0, -100, 100, 16)).toBe(-1);
  });
});
