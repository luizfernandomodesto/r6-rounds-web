/** O Rating: a conta que o analista passou, com o exemplo que ele mandou para conferir. */
import { describe, expect, it } from 'vitest';
import { painelIndividualStats, ratingDoTime } from '../src/index.ts';
import { rating, semRounds } from '../src/rating.ts';
import { ler } from './apoio.ts';

describe('Rating', () => {
  it('o exemplo conferido: 11 rounds, 2 kills, 8 mortes, 2 OPK, 1 plant e KOST em 8 de 11', () => {
    expect(rating({ ...semRounds(), rounds: 11, kills: 2, vivos: 3, kost: 8, opk: 2, plants: 1 })).toBeCloseTo(0.5888, 4);
  });

  it('nunca abaixo de 0, e 0 sem rounds', () => {
    expect(rating({ ...semRounds(), rounds: 1, opd: 1 })).toBe(0);
    expect(rating(semRounds())).toBe(0);
    expect(ratingDoTime([])).toBe(0);
  });

  const brisa = (...rounds: Parameters<typeof ler>[0]) => painelIndividualStats(ler(rounds)).total.geral.jogadores[0]!;
  const conta = (kpr: number, srv: number, kost: number, resto = 0) => -0.4118 + 0.9366 * kpr + 1.1667 * srv + 0.5909 * kost + resto;

  it('o round com kill, objetivo e vivo vale um KOST só', () => {
    expect(brisa({ k: '3 F T 0 F F' }, { k: '0 T F 0 F F' })).toMatchObject({ kost: 0.5, kpr: 1.5, srv: 0.5 });
  });

  it('o plant do ataque pesa; a desativação da defesa entra só pelo KOST', () => {
    expect(brisa({ lado: 'Attack', k: '0 T T 0 F F' }).rating).toBeCloseTo(conta(0, 0, 1, 0.264), 10);
    expect(brisa({ lado: 'Defense', k: '0 T T 0 F F' }).rating).toBeCloseTo(conta(0, 0, 1), 10);
  });

  it('primeiro duelo e 1vX', () => {
    expect(brisa({ duelo: 'OPK', quem: 'Brisa', k: '1 F F 0 F F', x: ['TRUE', ''] }).rating).toBeCloseTo(conta(1, 1, 1, 0.3211 + 0.6918), 10);
    expect(brisa({ duelo: 'OPD', quem: 'Brisa', k: '1 T F 0 F F' }).rating).toBeCloseTo(conta(1, 0, 1, -0.3029), 10);
  });

  it('round sem kills preenchidas não entra, nem o primeiro duelo dele', () => {
    const cheio = { k: '1 F F 0 T F' };
    expect(brisa(cheio, { duelo: 'OPD', quem: 'Brisa' }, { duelo: 'OPK', quem: 'Brisa' })).toMatchObject({ rating: brisa(cheio).rating, opk: 1, opd: 1 });
    // sem kills em nenhum round, não há Rating
    expect(brisa({ duelo: 'OPK', quem: 'Brisa' })).toMatchObject({ rating: 0, kost: 0, opk: 1 });
  });
});
