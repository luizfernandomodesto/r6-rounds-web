import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arteDoMapa } from './mapas';
import { coresDosJogadores, fotoDoJogador } from './jogadores';
import { ARQUIVOS_DE_TIME, COM_VERSAO_ESCURA, logoCompleta, logoNoTema, TIMES_DA_LIGA } from './times';

const existe = (caminho: string) => existsSync(new URL(`../../public${caminho}`, import.meta.url));

/** A logo sem nada enviado em People. */
const doSite = (nome: string) => logoCompleta(nome, new Map());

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

  it('toda logo de time existe, e a do time da liga é a mesma na lista de VODs', () => {
    for (const logo of ARQUIVOS_DE_TIME) expect(existe(logo), logo).toBe(true);
    for (const { nome, logo } of TIMES_DA_LIGA) expect(doSite(nome).claro).toBe(logo);
  });

  it('no escuro, a logo de tinta escura troca pela versão dela; as outras ficam', () => {
    for (const logo of ARQUIVOS_DE_TIME) {
      expect(logoNoTema(logo, 'claro')).toBe(logo);
      const noEscuro = logoNoTema(logo, 'escuro');
      expect(noEscuro === logo, logo).toBe(!COM_VERSAO_ESCURA.has(logo));
      expect(existe(noEscuro), noEscuro).toBe(true);
    }
    // nenhuma versão escura parada na pasta sem ser usada
    const naPasta = readdirSync(new URL('../../public/times/', import.meta.url)).filter((f) => f.endsWith('-escuro.webp'));
    expect(naPasta.map((f) => `/times/${f.replace('-escuro', '')}`).sort()).toEqual([...COM_VERSAO_ESCURA].sort());
    expect(existe('/marca/100t-escuro.webp')).toBe(true);
  });

  it.each([
    ['DarkZero AC', 'dz'],
    ['darkzero  academy', 'dz'],
    [' Team Liquid ', 'liquid'],
    ['Virtus.pro', 'vp'],
    ['FaZe', 'faze'],
    ['G2 Esports', 'g2'],
    ['Aelix', 'aelix'],
    ['Arial Arise', 'arial'],
    ['JJ', 'jj'],
    ['JJ & Co', 'jj'],
    ['HKM', 'hkm'],
    ['SESH', 'sesh'],
  ])('%s usa a logo %s', (nome, arquivo) => expect(doSite(nome).claro).toBe(`/times/${arquivo}.webp`));

  it.each(['', ' ', '-', 'Academy', 'Polvo Gaming', 'constructor', 'toString'])('"%s" não tem logo: fica o escudo do jogo', (nome) => expect(doSite(nome).generica).toBe(true));

  it('jogador sem foto fica com as iniciais', () => {
    expect(fotoDoJogador('Pipoca')).toBeNull();
    expect(fotoDoJogador('')).toBeNull();
  });

  it.each(['Bank', 'Border', 'Chalet', 'Club', 'Clubhouse', 'Consulate', 'Fortress', 'Kafe', 'Labs', 'Nighthaven Labs', 'Lair', 'Villa', 'Outro mapa'])('%s tem a foto grande e a pequena', (mapa) => {
    for (const grande of [true, false]) expect(existe(arteDoMapa(mapa, grande)), arteDoMapa(mapa, grande)).toBe(true);
  });
});

describe('a cor de cada jogador nos gráficos', () => {
  it('é a que o time escolheu, em qualquer ordem, mesmo com o nome escrito de outro jeito', () => {
    expect(coresDosJogadores(['Atom', 'GMZ', 'Hotancold', 'Spiritz', 'Kason'])).toEqual(['jog-azul', 'jog-laranja', 'jog-verde', 'jog-rosa', 'jog-vermelho']);
    expect(coresDosJogadores([' KASON ', 'Gomez'])).toEqual(['jog-vermelho', 'jog-laranja']);
  });

  it('quem entrou no time agora fica com a cor que sobrou, nunca com a de outro', () => {
    expect(coresDosJogadores(['Novato', 'GMZ', 'Hotancold', 'Spiritz', 'Kason'])).toEqual(['jog-azul', 'jog-laranja', 'jog-verde', 'jog-rosa', 'jog-vermelho']);
    const inventados = coresDosJogadores(['Pipoca', 'Brisa', 'Faísca', 'Trovão', 'Neblina']);
    expect(new Set(inventados).size).toBe(5);
    expect(inventados.every((c) => /^jog-[a-z]+$/.test(c))).toBe(true);
  });
});
