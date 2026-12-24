import { describe, expect, test } from 'vitest';
import { arrumar, paraOCss } from './grade';

const GERAL = 'hhhhkkkkkkkk/hhhhgggggggg/rrrrrdddjjjj';
const JOGADOR = 'hhhhhhhrrrrr/tttttttfffff/dddddddddddd/mmmmmmcccccc/wwwwwwssssss';
const junta = (linhas: string[]) => linhas.map((l) => l.replaceAll(' ', '')).join('/');
const sem = (molde: string, fora: string) => junta(arrumar(molde, new Set([...molde].filter((l) => !fora.includes(l)))));

describe('arrumação dos quadrados', () => {
  test('com todos à vista fica como no molde', () => {
    expect(sem(GERAL, '')).toBe(GERAL);
    expect(sem(JOGADOR, '')).toBe(JOGADOR);
  });

  test('quem fica ocupa o lugar de quem saiu', () => {
    expect(sem(GERAL, 'd')).toBe('hhhhkkkkkkkk/hhhhgggggggg/rrrrrrrjjjjj');
    expect(sem(GERAL, 'h')).toBe('kkkkkkkkkkkk/gggggggggggg/rrrrrdddjjjj');
    expect(sem(GERAL, 'rd')).toBe('hhhhkkkkkkkk/hhhhgggggggg/jjjjjjjjjjjj');
  });

  test('o quadrado alto perde a linha do vizinho que saiu', () => {
    expect(sem(GERAL, 'k')).toBe('hhhhgggggggg/rrrrrdddjjjj');
    expect(sem(GERAL, 'g')).toBe('hhhhkkkkkkkk/rrrrrdddjjjj');
    expect(sem(GERAL, 'kg')).toBe('hhhhhhhhhhhh/rrrrrdddjjjj');
    expect(sem(GERAL, 'rdj')).toBe('hhhhkkkkkkkk/hhhhgggggggg');
  });

  test('duas linhas que perderam alguém e cabem juntas viram uma', () => {
    expect(sem(JOGADOR, 'hf')).toBe('rrrrrttttttt/dddddddddddd/mmmmmmcccccc/wwwwwwssssss');
    expect(sem(JOGADOR, 'mw')).toBe('hhhhhhhrrrrr/tttttttfffff/dddddddddddd/ccccccssssss');
  });

  test('toda combinação dá linhas de 12, com cada quadrado num retângulo só', () => {
    for (const molde of [GERAL, JOGADOR]) {
      const letras = [...new Set(molde.replaceAll('/', ''))];
      for (let n = 1; n < 2 ** letras.length; n++) {
        const aVista = new Set(letras.filter((_, i) => n & (1 << i)));
        const linhas = arrumar(molde, aVista).map((l) => l.split(' '));
        expect(new Set(linhas.flat())).toEqual(aVista);
        for (const l of linhas) expect(l).toHaveLength(12);
        for (const letra of aVista) {
          const onde = linhas.flatMap((l, i) => (l.includes(letra) ? [{ i, de: l.indexOf(letra), ate: l.lastIndexOf(letra), quantas: l.filter((x) => x === letra).length }] : []));
          for (const [k, o] of onde.entries()) {
            expect(o.quantas).toBe(o.ate - o.de + 1);
            expect(o.i).toBe(onde[0]!.i + k);
            expect([o.de, o.ate]).toEqual([onde[0]!.de, onde[0]!.ate]);
          }
        }
      }
    }
  });

  test('nada à vista: nenhuma linha', () => {
    expect(arrumar(GERAL, new Set())).toEqual([]);
    expect(paraOCss(['h k', 'g g'])).toBe('"h k" "g g"');
  });
});
