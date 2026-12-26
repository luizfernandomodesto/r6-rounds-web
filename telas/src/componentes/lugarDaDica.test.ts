import { describe, expect, it } from 'vitest';
import { FOLGA, lugarDaDica, lugarDoBalao } from './lugarDaDica';

const alvo = (left: number, top: number, width = 80, height = 30) => ({ left, top, width, bottom: top + height });
const BALAO = { width: 330, height: 150 };

describe('o lugar do balão', () => {
  it('em cima do alvo e no meio dele', () => {
    expect(lugarDaDica(alvo(600, 400), BALAO, { width: 1440, height: 900 })).toEqual({ left: 475, top: 400 - FOLGA - 150 });
  });

  it('sem lugar em cima, vai para baixo', () => {
    expect(lugarDaDica(alvo(600, 100), BALAO, { width: 1440, height: 900 }).top).toBe(130 + FOLGA);
  });

  it('perto da borda, encosta nela sem passar', () => {
    const tela = { width: 390, height: 844 };
    expect(lugarDaDica(alvo(2, 400), BALAO, tela).left).toBe(8);
    expect(lugarDaDica(alvo(330, 400), BALAO, tela).left).toBe(390 - 330 - 8);
  });

  it('com uma borda à direita, para nela sem sair da tela; longe dela, nada muda', () => {
    const tela = { width: 390, height: 844 };
    const pequeno = { width: 96, height: 28 };
    expect(lugarDaDica(alvo(150, 400), pequeno, tela, 180).left).toBe(180 - 96);
    expect(lugarDaDica(alvo(60, 400), pequeno, tela, 180)).toEqual(lugarDaDica(alvo(60, 400), pequeno, tela));
    expect(lugarDaDica(alvo(60, 400), pequeno, tela, 40).left).toBe(8);
  });

  it('o que abre de um botão fica embaixo, começando com ele; sem lugar embaixo, em cima', () => {
    const tela = { width: 1440, height: 900 };
    const menu = { width: 240, height: 60 };
    expect(lugarDoBalao(alvo(600, 400), menu, tela)).toEqual({ left: 600, top: 430 + FOLGA });
    expect(lugarDoBalao(alvo(600, 850), menu, tela)).toEqual({ left: 600, top: 850 - FOLGA - 60 });
    expect(lugarDoBalao(alvo(1400, 400), menu, tela).left).toBe(1440 - 240 - 8);
  });

  it('nunca sai da tela, do celular mais estreito (e deitado) ao monitor, com o alvo em qualquer canto', () => {
    for (const tela of [{ width: 320, height: 568 }, { width: 568, height: 320 }, { width: 390, height: 844 }, { width: 1440, height: 900 }, { width: 2560, height: 1300 }]) {
      const balao = { width: Math.min(330, tela.width - 16), height: 170 };
      for (const x of [-40, 0, tela.width / 2, tela.width - 80, tela.width]) {
        for (const y of [-20, 0, 60, tela.height / 2, tela.height - 30, tela.height + 10]) {
          for (const { left, top } of [lugarDaDica(alvo(x, y), balao, tela), lugarDoBalao(alvo(x, y), balao, tela)])
            expect([left >= 8, left + balao.width <= tela.width - 8, top >= 8, top + balao.height <= tela.height - 8], `${tela.width}x${tela.height}, alvo em ${x}, ${y}`).toEqual([true, true, true, true]);
        }
      }
    }
  });
});
