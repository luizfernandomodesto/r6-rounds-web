import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arteDoMapa } from './mapas';
import { fotoDoJogador } from './jogadores';
import { TIMES_DA_LIGA } from './times';

const existe = (caminho: string) => existsSync(new URL(`../../public${caminho}`, import.meta.url));

describe('as fotos', () => {
  it.each(['Atom', 'GMZ', 'gomez', ' Hotancold ', 'KASON', 'Spiritz'])('%s tem retrato e rosto pequeno', (nome) => {
    for (const grande of [true, false]) {
      const foto = fotoDoJogador(nome, grande);
      expect(foto).not.toBeNull();
      expect(existe(foto!), foto!).toBe(true);
    }
  });

  it('os outros 9 times da liga têm logo', () => {
    expect(new Set(TIMES_DA_LIGA.map((x) => x.nome)).size).toBe(9);
    for (const { logo } of TIMES_DA_LIGA) expect(existe(logo), logo).toBe(true);
  });

  it('jogador sem foto fica com as iniciais', () => {
    expect(fotoDoJogador('Pipoca')).toBeNull();
    expect(fotoDoJogador('')).toBeNull();
  });

  it.each(['Bank', 'Border', 'Chalet', 'Club', 'Clubhouse', 'Consulate', 'Fortress', 'Kafe', 'Labs', 'Nighthaven Labs', 'Lair', 'Villa', 'Outro mapa'])('%s tem a foto grande e a pequena', (mapa) => {
    for (const grande of [true, false]) expect(existe(arteDoMapa(mapa, grande)), arteDoMapa(mapa, grande)).toBe(true);
  });
});
