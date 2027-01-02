import { describe, expect, it } from 'vitest';
import type { ResumoDaPartida } from '../../../../shared/partidas.ts';
import { type Escolhas, escolher } from './contas';

const jogo = (id: string, dia: string, campeonato: string, time1: string, time2: string): ResumoDaPartida => ({
  id, dia, campeonato, time1, time2, fase: id === 'c' ? 'Grand Final' : null, formato: 3, ordem: 1, placar1: 2, placar2: 0, mapas: [],
});
const PARTIDAS = [
  jogo('a', '2031-05-20', 'LB 2031 Stage 1', 'Capivaras', 'Os Pandas'), jogo('b', '2031-05-14', 'LB 2031 Stage 1', 'Pandas', 'Jacaré Team'), jogo('c', '2031-05-13', 'Copa Abacate 2031', 'Capivaras', 'Pandas'),
];
const LIGAS = [{ campeonato: 'LB 2031 Stage 1', liga: 'Liga Banana', temporada: 2031 }];
const quais = (mais: Partial<Escolhas>) => escolher(PARTIDAS, LIGAS, { texto: '', periodo: '', campeonato: '', time: '', ...mais }, new Date(2031, 4, 20, 23)).map((p) => p.id).join('');

describe('a lista das partidas oficiais', () => {
  it('a busca olha os times, o campeonato, a fase e a liga, em qualquer ordem e sem acento', () => {
    expect(['', 'pandas', 'JACARE', 'banana', 'capi final', 'stage pandas', 'nada'].map((texto) => quais({ texto }))).toEqual(['abc', 'abc', 'b', 'ab', 'c', 'ab', '']);
  });

  it('o time escolhido é aquele nome, e não um parecido', () => {
    expect([quais({ time: 'Pandas' }), quais({ time: 'Os Pandas' }), quais({ time: 'Capivaras', campeonato: 'Copa Abacate 2031' })]).toEqual(['bc', 'a', 'c']);
  });

  it('o período conta hoje: 7 dias vão de 14 a 20', () => {
    expect([quais({ periodo: '7' }), quais({ periodo: '30' })]).toEqual(['ab', 'abc']);
  });
});
