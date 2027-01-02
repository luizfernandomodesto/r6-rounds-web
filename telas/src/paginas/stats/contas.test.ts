import { describe, expect, it } from 'vitest';
import type { Stats } from '../../../../shared/stats.ts';
import { bombsDaEquipe, bombsDoCenario, cobertura, disputar, eventosDaEquipe, ligaDaEquipe, linhasDosJogadores, linhasDosOperadores, mapasDaEquipe, melhorTime, minimoDeRounds, minimoEntre, numerosDaEquipe, rankingDeTimes, type Recorte, type TimeNoRanking, TUDO } from './contas';
import { lerEventos } from './eventos';

const S1 = 'north-america-league/stage-1';
const S2 = 'north-america-league/stage-2';
const OSAKA = 'standalone/osaka-major';
const time = (atk: [number, number], def: [number, number], [ganhos, perdidos]: [number, number], maps = ganhos + perdidos) => ({
  atk_wins: atk[0], atk_total: atk[1], def_wins: def[0], def_total: def[1], maps, overtimes_won: ganhos, overtimes_lost: perdidos, total_rounds: atk[1] + def[1], total_wins: atk[0] + def[0],
});
const stats: Stats = {
  meta: { mapas: ['bank', 'villa'], eventos: [S1, S2, OSAKA] },
  times: {
    Azul: { logo: 'a.png', mapas: { bank: { [S1]: time([6, 10], [3, 10], [1, 1]), [S2]: time([1, 5], [5, 5], [1, 0], 2) }, villa: { [S1]: time([0, 0], [4, 8], [0, 1]), [OSAKA]: time([9, 30], [9, 30], [0, 3]) } } },
    Cinza: { logo: '', mapas: {} },
    Rosa: { logo: 'r.png', mapas: { bank: { [S1]: time([2, 2], [1, 1], [0, 0]) } } },
  },
  jogadores: {
    1: {
      nome: 'Uva', time: 'Azul', logo: 'a.png', foto: 'u.png', mapas: {
        bank: { [S1]: { rounds: 10, kills: 9, deaths: 5, opening_kills: 3, opening_deaths: 1, headshots: 4, gadget_kills: 1, kost_sum: 7, kost_weight: 10, plants: 1, clutches: 0 } },
        villa: { [S2]: { rounds: 30, kills: 11, deaths: 20, headshots: 3, gadget_kills: 1, kost_sum: 15, kost_weight: 30, plants: 0, clutches: 2 } },
      },
    },
    2: { nome: 'Kiwi', time: 'Cinza', logo: '', mapas: { bank: { [S1]: { rounds: 4, kills: 0, deaths: 4 } } } },
  },
  operadores: {
    Ash: { picks: { bank: { [S1]: { Attack: { picks: 10, wins: 6 }, por_time: { Azul: { Attack: { picks: 4, wins: 1 } } } } } }, bans: { bank: { [S1]: { total: 3, lado: 'Attack', por_time: { Azul: 2, Rosa: 1 } } } } },
    Mute: { picks: {}, bans: { villa: { [S1]: { total: 2, lado: 'Defense' } } } },
  },
  bombsites: {
    bank: {
      '2F Sala': {
        global: { [S1]: { rounds: 30, atk_wins: 12, def_wins: 18 }, [S2]: { rounds: 10, atk_wins: 8, def_wins: 2 } },
        por_time: { Azul: { [S1]: { Attack: { rounds: 10, wins: 6 }, Defense: { rounds: 4, wins: 1 } }, [S2]: { Attack: { rounds: 2, wins: 0 } } } },
      },
    },
  },
};
const com = (mais: Partial<Recorte> = {}): Recorte => ({ ...TUDO, ...mais });
const so = (...eventos: string[]) => com({ eventos: new Set(eventos) });
const eventos = lerEventos(stats.meta.eventos);

describe('um time', () => {
  it('soma os mapas e os eventos escolhidos; os mapas ganhos e perdidos vêm da fonte, não do campo `maps`, que conta mapas sem round nenhum', () => {
    expect(numerosDaEquipe(stats, 'Azul', TUDO)).toEqual({ atk: { w: 16, n: 45, valor: 16 / 45 }, def: { w: 21, n: 53, valor: 21 / 53 }, geral: { w: 37, n: 98, valor: 37 / 98 }, ganhos: 2, perdidos: 5 });
    expect(numerosDaEquipe(stats, 'Azul', { ...so(S1), mapa: 'bank' })).toMatchObject({ geral: { w: 9, n: 20 }, ganhos: 1, perdidos: 1 });
    expect(numerosDaEquipe(stats, 'Não Existe', TUDO).geral).toEqual({ w: 0, n: 0, valor: 0 });
  });

  it('todos os mapas da fonte aparecem, também o que ele não jogou', () => {
    expect(mapasDaEquipe(stats, 'Azul', new Set([S2])).map((m) => [m.mapa, m.geral.n])).toEqual([['bank', 10], ['villa', 0]]);
  });

  it('os eventos vêm na ordem do ano, só os que ele jogou; a liga é a em que mais jogou, e torneio não conta', () => {
    expect(eventosDaEquipe(stats, 'Azul', '', eventos).map((e) => e.evento.slug)).toEqual([S1, S2, OSAKA]);
    expect(eventosDaEquipe(stats, 'Azul', 'bank', eventos).map((e) => e.geral.n)).toEqual([20, 10]);
    expect(ligaDaEquipe(stats, 'Azul', eventos)).toBe('North America League');
    expect(ligaDaEquipe(stats, 'Cinza', eventos)).toBe('');
  });

  it('os bombs, com cada lado separado', () => {
    expect(bombsDaEquipe(stats, 'Azul', TUDO)).toEqual([{ mapa: 'bank', bomb: '2F Sala', atk: { w: 6, n: 12, valor: 0.5 }, def: { w: 1, n: 4, valor: 0.25 } }]);
    expect(bombsDaEquipe(stats, 'Azul', com({ mapa: 'villa' }))).toEqual([]);
  });
});

describe('o ranking', () => {
  it('só entra quem tem round no que foi escolhido', () => {
    expect(rankingDeTimes(stats, TUDO).map((t) => t.nome)).toEqual(['Azul', 'Rosa']);
    expect(rankingDeTimes(stats, com({ mapa: 'villa' })).map((t) => t.nome)).toEqual(['Azul']);
    expect(rankingDeTimes(stats, so())).toEqual([]);
  });

  it('com um bomb, ou sem ver os números dos times, conta pelos bombs', () => {
    const doBomb = { nome: 'Azul', logo: 'a.png', geral: { w: 7, n: 16 }, atk: { w: 6, n: 12 }, ganhos: 0, perdidos: 0 };
    expect(rankingDeTimes(stats, com({ mapa: 'bank', bomb: '2F Sala' }))).toMatchObject([doBomb]);
    expect(rankingDeTimes({ ...stats, times: {} }, TUDO, true)).toMatchObject([{ ...doBomb, logo: '' }]);
  });

  const t = (nome: string, w: number, n: number, ganhos = 0): TimeNoRanking => ({ nome, logo: '', geral: { w, n, valor: w / n }, atk: { w: 0, n: 0, valor: 0 }, def: { w, n, valor: w / n }, ganhos, perdidos: 1 });
  const lista = [t('Sorte', 5, 5, 1), t('Meio', 50, 100, 9), t('Bom', 60, 100), t('Empate', 90, 150), t('Mal', 10, 100)];

  it('o mínimo é um terço do time do meio, e nunca menos que o piso', () => {
    expect(minimoDeRounds(lista, 'geral', false)).toBe(33);
    expect(minimoEntre([9, 9, 9], 12)).toBe(12);
    expect(minimoEntre([], 6)).toBe(6);
  });

  it('do maior winrate para o menor, com o empate para quem jogou mais; quem jogou pouco fica no fim, sem lugar', () => {
    expect(disputar(lista, 'geral', 33).map((x) => [x.nome, x.lugar])).toEqual([['Empate', 1], ['Bom', 2], ['Meio', 3], ['Mal', 4], ['Sorte', null]]);
    expect(melhorTime(lista, 'geral', false)?.nome).toBe('Empate');
    expect(melhorTime(lista, 'atk', false)).toBeUndefined();
  });

  it('em outra ordem o lugar continua o do winrate, e quem jogou pouco continua no fim, menos pelo nome e pelos rounds', () => {
    const nomes = (id: string, sentido: 'ascending' | 'descending') => disputar(lista, 'geral', 33, { id, sentido }).map((x) => x.nome);
    expect(nomes('geral', 'ascending')).toEqual(['Mal', 'Meio', 'Empate', 'Bom', 'Sorte']);
    expect(nomes('mapas', 'descending')).toEqual(['Meio', 'Empate', 'Bom', 'Mal', 'Sorte']);
    expect(nomes('time', 'ascending')).toEqual(['Bom', 'Empate', 'Mal', 'Meio', 'Sorte']);
    expect(nomes('rounds', 'ascending')[0]).toBe('Sorte');
    // com um lado escolhido, os rounds são os dele: nenhum deles tem round de ataque, e vale a ordem de antes
    expect(disputar(lista, 'def', 33, { id: 'rounds', sentido: 'descending' }, 'def')[0]?.nome).toBe('Empate');
    expect(disputar(lista, 'geral', 33, { id: 'geral', sentido: 'ascending' })[0]).toMatchObject({ nome: 'Mal', lugar: 4 });
  });
});

describe('o cenário', () => {
  it('num bomb, os dois lados somam os rounds', () => {
    expect(bombsDoCenario(stats, TUDO)).toEqual([{ mapa: 'bank', bomb: '2F Sala', rounds: 40, atk: { w: 20, n: 40, valor: 0.5 }, def: { w: 20, n: 40, valor: 0.5 } }]);
    expect(bombsDoCenario(stats, so(S1))[0]?.atk.valor).toBe(0.4);
    expect(bombsDoCenario(stats, so(OSAKA))).toEqual([]);
  });

  it('jogadores: as médias saem das somas, não da média dos mapas', () => {
    expect(linhasDosJogadores(stats, TUDO, 'Azul')).toEqual([{ chave: '1', nome: 'Uva', time: 'Azul', logo: 'a.png', foto: 'u.png', rounds: 40, kills: 20, deaths: 25, rating: expect.closeTo(0.8767, 4) as number, kd: 0.8, kpr: 0.5, kost: 0.55, hs: 7 / 18, opk: { w: 3, n: 4, valor: 0.75 }, plants: 1, clutches: 2 }]);
    expect(linhasDosJogadores(stats, com({ mapa: 'bank' })).find((l) => l.nome === 'Kiwi')).toMatchObject({ foto: '', rating: null, kd: 0, kpr: 0, kost: null, hs: null, opk: { n: 0 } });
    expect(linhasDosJogadores(stats, so(OSAKA))).toEqual([]);
  });

  it('o HS% nunca passa de 100%', () => {
    const torto = { ...stats, jogadores: { 1: { nome: 'Uva', time: 'Azul', logo: '', mapas: { bank: { [S1]: { rounds: 5, kills: 2, deaths: 1, headshots: 2, gadget_kills: 1 } } } } } };
    expect(linhasDosJogadores(torto, TUDO)[0]?.hs).toBe(1);
  });

  it('a cobertura: os rounds que a fonte detalhou contra os jogados', () => {
    // os dois times somam 101 rounds, e num round jogam dois
    expect(cobertura(stats, 'bombs', TUDO)).toEqual({ n: 40, total: 51 });
    expect(cobertura(stats, 'bombs', TUDO, 'Azul')).toEqual({ n: 16, total: 98 });
    // 10 picks de ataque, cinco por time em cada round
    expect(cobertura(stats, 'operadores', { ...so(S1), mapa: 'bank' })).toEqual({ n: 1, total: 12 });
    expect(cobertura(stats, 'bombs', { ...so(S1), mapa: 'bank' })).toBeNull();
    expect(cobertura({ ...stats, times: {} }, 'bombs', TUDO)).toBeNull();
  });

  it('operadores: o lado vale para os picks e para os bans; com um time, só os dele', () => {
    expect(linhasDosOperadores(stats, 'Attack', TUDO)).toEqual([{ nome: 'Ash', picks: { w: 6, n: 10, valor: 0.6 }, bans: 3 }]);
    expect(linhasDosOperadores(stats, 'Defense', TUDO)).toEqual([{ nome: 'Mute', picks: { w: 0, n: 0, valor: 0 }, bans: 2 }]);
    expect(linhasDosOperadores(stats, 'Attack', TUDO, 'Azul')).toEqual([{ nome: 'Ash', picks: { w: 1, n: 4, valor: 0.25 }, bans: 2 }]);
    expect(linhasDosOperadores(stats, 'Defense', TUDO, 'Azul')).toEqual([]);
  });
});
