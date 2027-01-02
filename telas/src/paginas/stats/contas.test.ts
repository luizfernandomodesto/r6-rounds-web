import { describe, expect, it } from 'vitest';
import type { Stats } from '../../../../shared/stats.ts';
import { type Escolhas, linhasDosBombs, linhasDosJogadores, linhasDosOperadores, linhasDosTimes } from './contas';

const time = (atk: [number, number], def: [number, number], maps: number) => ({ atk_wins: atk[0], atk_total: atk[1], def_wins: def[0], def_total: def[1], maps, total_rounds: atk[1] + def[1], total_wins: atk[0] + def[0] });
const stats: Stats = {
  meta: { mapas: ['bank', 'villa'], eventos: ['s1', 's2'] },
  times: {
    Azul: { logo: 'a.png', mapas: { bank: { s1: time([6, 10], [3, 10], 2), s2: time([1, 5], [5, 5], 1) }, villa: { s1: time([0, 0], [4, 8], 1) } } },
    Cinza: { logo: '', mapas: {} },
  },
  jogadores: {
    1: {
      nome: 'Uva', time: 'Azul', logo: 'a.png', mapas: {
        bank: { s1: { rounds: 10, kills: 9, deaths: 5, headshots: 4, gadget_kills: 1, kost_sum: 7, kost_weight: 10, plants: 1, clutches: 0 } },
        villa: { s2: { rounds: 30, kills: 11, deaths: 20, headshots: 3, gadget_kills: 1, kost_sum: 15, kost_weight: 30, plants: 0, clutches: 2 } },
      },
    },
    2: { nome: 'Kiwi', time: 'Cinza', logo: '', mapas: { bank: { s1: { rounds: 4, kills: 0, deaths: 4 } } } },
  },
  operadores: {
    Ash: { picks: { bank: { s1: { Attack: { picks: 10, wins: 6 } } } }, bans: { bank: { s1: { total: 3, lado: 'Attack' } } } },
    Mute: { picks: {}, bans: { villa: { s1: { total: 2, lado: 'Defense' } } } },
  },
  bombsites: {
    bank: {
      '2F': {
        global: { s1: { rounds: 30, atk_wins: 12, def_wins: 18 }, s2: { rounds: 10, atk_wins: 8, def_wins: 2 } },
        por_time: { Azul: { s1: { Attack: { rounds: 10, wins: 6 }, Defense: { rounds: 4, wins: 1 } }, s2: { Attack: { rounds: 2, wins: 0 } } } },
      },
    },
  },
};
const com = (mais: Partial<Escolhas> = {}): Escolhas => ({ mapa: '', evento: '', time: '', operador: '', lado: '', ...mais });

describe('as contas dos stats agregados', () => {
  it('times: somam mapas e eventos; com um lado, os rounds são os dele', () => {
    expect(linhasDosTimes(stats, com())).toEqual([{ nome: 'Azul', logo: 'a.png', mapas: 4, rounds: 38, wr: 50, atkWr: 46.7, defWr: 52.2 }]);
    expect(linhasDosTimes(stats, com({ lado: 'Attack' }))[0]).toMatchObject({ rounds: 15, atkWr: 46.7 });
    expect(linhasDosTimes(stats, com({ mapa: 'villa' }))[0]).toMatchObject({ rounds: 8, atkWr: null, defWr: 50 });
    expect(linhasDosTimes(stats, com({ mapa: 'villa', lado: 'Attack' }))).toEqual([]);
    expect(linhasDosTimes(stats, com({ time: 'Não Existe' }))).toEqual([]);
  });

  it('bombs: sem time, os dois lados somam 100; com um time, cada lado tem os rounds dele', () => {
    expect(linhasDosBombs(stats, com())).toEqual([{ mapa: 'bank', bomb: '2F', rounds: 40, atkWr: 50, defWr: 50 }]);
    expect(linhasDosBombs(stats, com({ evento: 's1' }))[0]).toMatchObject({ rounds: 30, atkWr: 40, defWr: 60 });
    expect(linhasDosBombs(stats, com({ time: 'Azul' }))[0]).toMatchObject({ rounds: 16, atkWr: 50, defWr: 25 });
    expect(linhasDosBombs(stats, com({ time: 'Azul', lado: 'Attack' }))[0]).toMatchObject({ rounds: 12 });
    expect(linhasDosBombs(stats, com({ time: 'Azul', lado: 'Defense' }))[0]).toMatchObject({ rounds: 4 });
    expect(linhasDosBombs(stats, com({ time: 'Azul', lado: 'Defense', evento: 's2' }))).toEqual([]);
  });

  it('jogadores: as médias saem das somas, não da média dos mapas', () => {
    expect(linhasDosJogadores(stats, com({ time: 'Azul' }))).toEqual([{ chave: '1', nome: 'Uva', time: 'Azul', logo: 'a.png', rounds: 40, kills: 20, deaths: 25, kpr: 0.5, kost: 55, hs: 38.9, plants: 1, clutches: 2 }]);
    expect(linhasDosJogadores(stats, com({ mapa: 'bank' })).find((l) => l.nome === 'Kiwi')).toMatchObject({ kpr: 0, kost: null, hs: null });
  });

  it('operadores: o lado vale para os picks e para os bans', () => {
    expect(linhasDosOperadores(stats, com())).toEqual([{ nome: 'Ash', picks: 10, bans: 3, presenca: 13, wr: 60 }, { nome: 'Mute', picks: 0, bans: 2, presenca: 2, wr: null }]);
    expect(linhasDosOperadores(stats, com({ lado: 'Defense' })).map((l) => l.nome)).toEqual(['Mute']);
    expect(linhasDosOperadores(stats, com({ mapa: 'bank', operador: 'Mute' }))).toEqual([]);
  });
});
