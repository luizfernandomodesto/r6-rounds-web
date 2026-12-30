import { describe, expect, it } from 'vitest';
import { fundoChapado, oQueAparece, type Pontos, semFundo } from './pontos';

type Cor = readonly [number, number, number, number];
const NADA: Cor = [0, 0, 0, 0];
const BRANCO: Cor = [255, 255, 255, 255];
const PRETO: Cor = [0, 0, 0, 255];

/** Um desenho em letras: cada letra é uma cor. */
function desenho(linhas: string[], cores: Record<string, Cor>): Pontos {
  return { width: linhas[0]!.length, height: linhas.length, data: new Uint8ClampedArray(linhas.join('').split('').flatMap((l) => [...cores[l]!])) };
}
const opacidades = (data: Uint8ClampedArray, largura: number): number[][] =>
  Array.from({ length: data.length / 4 / largura }, (_, y) => Array.from({ length: largura }, (_, x) => data[(y * largura + x) * 4 + 3]!));

describe('as contas nos pontos da imagem', () => {
  it('acha o que aparece dentro da sobra transparente', () => {
    expect(oQueAparece(desenho(['......', '..##..', '...#..', '......'], { '.': NADA, '#': PRETO }))).toEqual({ x: 2, y: 1, largura: 2, altura: 2 });
    expect(oQueAparece(desenho(['...', '...'], { '.': NADA }))).toBeNull();
  });

  it('fundo chapado: beirada opaca de uma cor só', () => {
    const cores = { '.': BRANCO, '#': PRETO, ' ': NADA };
    expect(fundoChapado(desenho(['.....', '.###.', '.....'], cores))).toEqual([255, 255, 255]);
    expect(fundoChapado(desenho(['     ', ' ### ', '     '], cores))).toBeNull();
    expect(fundoChapado(desenho(['..###', '.####', '..###'], cores))).toBeNull();
  });

  it('tira só o fundo ligado à beirada: o branco de dentro do desenho fica', () => {
    const p = desenho(['.......', '.#####.', '.#...#.', '.#####.', '.......'], { '.': BRANCO, '#': PRETO });
    const limpo = semFundo(p, [255, 255, 255])!;
    expect(opacidades(limpo, 7)).toEqual([
      [0, 0, 0, 0, 0, 0, 0],
      [0, 255, 255, 255, 255, 255, 0],
      [0, 255, 255, 255, 255, 255, 0],
      [0, 255, 255, 255, 255, 255, 0],
      [0, 0, 0, 0, 0, 0, 0],
    ]);
  });

  it('na divisa, o meio-termo com o fundo vira transparência com a cor do desenho, sem contorno claro', () => {
    const p = desenho(['.......', '.-###-.', '.-###-.', '.-###-.', '.......'], { '.': BRANCO, '#': PRETO, '-': [128, 128, 128, 255] });
    const limpo = semFundo(p, [255, 255, 255])!;
    const i = (2 * 7 + 1) * 4;
    expect(limpo[i]).toBeLessThan(5);
    expect(limpo[i + 3]).toBeGreaterThan(110);
    expect(limpo[i + 3]).toBeLessThan(145);
  });

  it('divisa borrada em vários pontos também fica limpa, e o outro lado do traço fino não muda', () => {
    const c = (n: number): Cor => [n, n, n, 255];
    const cores = { '.': BRANCO, a: c(200), b: c(120), c: c(50), '#': PRETO };
    const linha = '..abc#cba.abc#cba..';
    const p = desenho(['.'.repeat(19), ...Array.from({ length: 5 }, () => linha), '.'.repeat(19)], cores);
    const meio = opacidades(semFundo(p, [255, 255, 255])!, 19)[3]!;
    expect(meio[2]).toBeLessThan(70);
    expect(meio[3]).toBeLessThan(145);
    expect(meio[5]).toBe(255);
    const preso = desenho(['.......', '.#####.', '.#bbb#.', '.#b.b#.', '.#bbb#.', '.#####.', '.......'], cores);
    expect(opacidades(semFundo(preso, [255, 255, 255])!, 7)[3]).toEqual([0, 255, 255, 255, 255, 255, 0]);
  });

  it('não oferece tirar quando não sobraria nada', () => {
    expect(semFundo(desenho(['...', '...', '...'], { '.': BRANCO }), [255, 255, 255])).toBeNull();
  });
});
