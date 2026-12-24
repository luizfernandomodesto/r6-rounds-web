/** O relógio das kills, com horas inventadas e contas feitas à mão. */
import { describe, expect, it } from 'vitest';
import { faixasDoRelogio, painelRelogio, tabelaKillTimings, type Celula } from '../src/index.ts';
import { ler } from './apoio.ts';

const TITULOS = ['Date', 'Team', 'Map', 'Round', 'Side', 'W/L', 'Bomb', 'Player', 'Event', 'Clock', 'Post-plant', 'Link'];
const ev = (n: string, quem: string, tipo: string, relogio = '', posPlant = '', lado = 'Attack'): Celula[] => [
  '01/05/26', 'Lobos', 'Bank', n, lado, 'W', '(Bank) CEO', quem, tipo, relogio, posPlant, '',
];
const rounds = [
  { n: '1', wl: 'W', duelo: 'OPK', quem: 'Brisa' },
  { n: '2', wl: 'W', duelo: 'OPD', quem: 'Lume' },
  { n: '3', wl: 'W', duelo: 'OPK', quem: 'Lume', tier: '2' },
  { n: '4', wl: 'W', duelo: 'OPK', quem: 'Lume' },
];

describe('sem horas', () => {
  it('diz que ainda não há dado', () => {
    const p = painelRelogio(ler(rounds, [], [TITULOS, ev('1', 'Brisa', 'Kill'), ev('1', 'LME', 'Died', '?')]));
    expect(p.temHora).toBe(false);
    expect(p.linhas).toEqual({ total: 2, comRelogio: 0, depoisDoPlant: 0, semHora: 2 });
    expect(p.primeiroDuelo).toMatchObject({ rounds: 0, incompletos: 1, relogio: { quantos: 0, media: null } });
    expect(p.plants).toEqual({ quantos: 0, media: null });
  });
  it('aba vazia', () => {
    expect(painelRelogio(ler(rounds))).toMatchObject({ temHora: false, linhas: { total: 0 } });
  });
});

describe('com horas', () => {
  const d = ler(rounds, [], [
    TITULOS,
    ev('1', 'LME', 'Kill', '1:10'),
    ev('1', 'Brisa', 'Kill', '2:40'), // a primeira do round, mesmo vindo depois na aba
    ev('1', 'Brisa', 'Plant', '1:00'),
    ev('1', 'Brisa', 'Kill', '', '0:12'),
    ev('2', 'LME', 'Died', '2:30'),
    ev('2', 'Brisa', 'Kill', '2:31'), // 2:31 ainda é da primeira faixa
    ev('3', 'LME', 'Kill', '2:00'),
    ev('3', 'Brisa', 'Died', '?'),
    ev('4', '?', 'Plant', '0:50'),
    ev('4', 'LME', 'Kill', '', '0:05'),
    ev('4', 'Enemy', 'Plant', '0:20', '', 'Defense'),
  ]);
  const p = painelRelogio(d);
  it('separa por faixa, por jogador e pelo plant', () => {
    expect(p.temHora).toBe(true);
    expect(p.faixas.map((f) => f.rotulo)).toEqual(['3:00 - 2:31', '2:30 - 2:01', '2:00 - 1:31', '1:30 - 1:01', '1:00 - 0:31', '0:30 - 0:00']);
    expect(p.time.porFaixa).toEqual([
      { kills: 2, mortes: 0 }, { kills: 0, mortes: 1 }, { kills: 1, mortes: 0 }, { kills: 1, mortes: 0 }, { kills: 0, mortes: 0 }, { kills: 0, mortes: 0 },
    ]);
    expect(p.time.antesDoPlant).toEqual({ kills: 4, mortes: 1 });
    expect(p.time.depoisDoPlant).toEqual({ kills: 2, mortes: 0 });
    expect(p.jogadores[0]).toMatchObject({
      jogador: 'Brisa', antesDoPlant: { kills: 2, mortes: 0 }, depoisDoPlant: { kills: 1, mortes: 0 }, relogioDasKills: { quantos: 2, media: 155.5 },
    });
    expect(p.jogadores[1]).toMatchObject({ relogioDasKills: { quantos: 2, media: 95 }, relogioDasMortes: { quantos: 1, media: 150 } });
  });
  it('primeiro duelo só nos rounds em que todas as horas estão lá', () => {
    expect(p.primeiroDuelo).toEqual({
      rounds: 3, incompletos: 1, depoisDoPlant: 1,
      relogio: { quantos: 2, media: (160 + 151) / 2 }, opk: { quantos: 1, media: 160 }, opd: { quantos: 1, media: 151 },
    });
    expect(p.roundsComHora).toBe(4);
  });
  it('plant médio é só o nosso, no ataque', () => {
    expect(p.plants).toEqual({ quantos: 2, media: 55 });
  });
  it('o tier vem do round; os outros filtros valem', () => {
    expect(painelRelogio(d, { tiers: { 1: false, 2: true, 3: false } }).linhas.total).toBe(2);
    expect(painelRelogio(d, { lado: 'def' }).linhas.total).toBe(1);
    expect(painelRelogio(d, { bomb: '(Bank) Basement' }).linhas.total).toBe(0);
    expect(painelRelogio(d, { fim: '01/04/26' }).linhas.total).toBe(0);
    expect(tabelaKillTimings(d, { jogador: 'Brisa', tipo: 'kill' })).toHaveLength(3);
    expect(tabelaKillTimings(d, { jogador: 'enemy' })).toHaveLength(1);
  });
  it('tamanho das faixas', () => {
    expect(faixasDoRelogio(60).map((f) => f.rotulo)).toEqual(['3:00 - 2:01', '2:00 - 1:01', '1:00 - 0:00']);
    expect(faixasDoRelogio(180)).toHaveLength(1);
    expect(painelRelogio(d, {}, 60).time.porFaixa.map((f) => f.kills)).toEqual([2, 2, 0]);
  });
  it('relógio que não existe no jogo vira aviso', () => {
    const x = ler(rounds, [], [TITULOS, ev('1', 'Brisa', 'Kill', '9:99'), ev('1', 'Brisa', 'Kill', '3:20'), ev('2', 'Brisa', 'Plant', '3:00')]);
    expect(x.avisos.find((a) => a.codigo === 'relogio-ilegivel')?.linhas).toEqual([2, 3]);
    // 3:00 é o começo do round e vale.
    expect(x.eventos.map((e) => e.relogio)).toEqual([null, null, 180]);
  });
});
