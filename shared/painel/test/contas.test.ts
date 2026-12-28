/** Tabelas pequenas escritas à mão, com os números calculados à mão. */
import { describe, expect, it } from 'vitest';
import {
  adversariosDoPeriodo, mapasEBombs, painelBombStats, painelHomepage, painelIndividualStats, painelRelogio, painelRoundTracker,
  painelStratsStats, periodoDosDados, stratsDisponiveis, tabelaDeMapas,
} from '../src/index.ts';
import { ler } from './apoio.ts';

const semIgual = { igualPlanilha: false };

describe('Homepage', () => {
  const d = ler(
    [
      { duelo: 'OPK', quem: 'Brisa', lado: 'Attack' },
      { duelo: 'OPD', quem: 'Brisa', lado: 'Defense' },
      { duelo: 'OPK', quem: 'Lume', lado: 'Defense', tier: '2' },
      { duelo: 'OPK', quem: 'Lume', lado: 'Defense', time: 'Lobos\t' },
      { duelo: 'OPK', quem: 'Lume', lado: 'Defense', tier: '' },
      { duelo: 'OPD', quem: 'Lume', lado: 'Attack', mapa: 'Consulate' },
    ],
    [
      { atk: '4x2', def: '5x1' }, // W 9x3
      { atk: '1x5', def: '3x3', tier: '2', dia: '01/12/26' }, // L 4x8
      { atk: '3x3', def: '3x3', time: 'Farol', dia: '01/11/26' }, // T
      { atk: '0x3', def: '', mapa: 'Villa' }, // sem placar completo
      { atk: '6x0', def: '6x0', mapa: 'Consulate' }, // fora da lista da Homepage
    ],
  );
  const bank = (p: ReturnType<typeof painelHomepage>) => p.mapas.find((m) => m.mapa === 'Bank');

  it('soma por mapa, com todos os tiers', () => {
    const p = painelHomepage(d);
    expect(p.mapas.map((m) => m.mapa)).toEqual(['Bank', 'Border', 'Chalet', 'Club', 'Fortress', 'Kafe', 'Labs', 'Lair', 'Villa']);
    expect(bank(p)).toEqual({
      mapa: 'Bank', scrims: 3, scrimsPct: 3 / 4, rounds: 36, wins: 1, winPct: 1 / 3, losses: 1, lossPct: 1 / 3, draws: 1, drawPct: 1 / 3,
      def: { w: 11, l: 7, winPct: 11 / 18 }, atk: { w: 8, l: 10, winPct: 8 / 18 },
      duelos: { geral: { opk: 3, opd: 1 }, atk: { opk: 1, opd: 0 }, def: { opk: 2, opd: 1 } },
    });
    // O mapa sem o placar da defesa conta como jogado, mas não como W, L ou T.
    expect(p.mapas.at(-1)).toMatchObject({ mapa: 'Villa', scrims: 1, wins: 0, losses: 0, draws: 0, rounds: 3, atk: { w: 0, l: 3 } });
    expect(p.totais).toEqual({ wins: 1, losses: 1, draws: 1, total: 3 });
    expect(p.foraDaLista).toEqual([{ mapa: 'Consulate', scrims: 1 }]);
  });
  it('semanas começam na segunda; o empate conta como mapa jogado', () => {
    // 01/05/26 e 01/12/26 são segundas; 01/11/26 é o domingo da primeira semana.
    expect(painelHomepage(d).semanas).toEqual([{ dia: 46027, winPct: 1 / 2, mapas: 2 }, { dia: 46034, winPct: 0, mapas: 1 }]);
  });
  it('peso do tier multiplica; tier desligado some', () => {
    const p = painelHomepage(d, { tiers: { 1: 1, 2: 0.5, 3: false } });
    expect(bank(p)).toMatchObject({ scrims: 2.5, losses: 0.5, atk: { w: 7.5, l: 7.5 } });
    expect(bank(painelHomepage(d, { tiers: { 1: false, 2: true, 3: false } }))).toMatchObject({ scrims: 1, wins: 0, losses: 1 });
  });
  it('por adversário ignora o tier; o nome com tab não casa, como na planilha', () => {
    const f = { porAdversario: true, adversario: 'lobos', tiers: { 1: false, 2: false, 3: false } };
    expect(bank(painelHomepage(d, f))).toMatchObject({ scrims: 2, duelos: { geral: { opk: 3, opd: 1 } } });
    expect(bank(painelHomepage(d, f, semIgual))).toMatchObject({ scrims: 2, duelos: { geral: { opk: 4, opd: 1 } } });
  });
  it('caixinha ligada sem nome = todos, também no gráfico das semanas (como a planilha de hoje)', () => {
    const f = { porAdversario: true };
    expect(bank(painelHomepage(d, f))?.scrims).toBe(3);
    expect(painelHomepage(d, f).semanas).toEqual(painelHomepage(d).semanas);
    expect(painelHomepage(d, { ...f, adversario: '  ' }, semIgual).semanas).toEqual(painelHomepage(d).semanas);
  });
  it('com a caixinha ligada e sem nome o tier não conta nas semanas, e com nome só entram os mapas dele', () => {
    const semTiers = { porAdversario: true, tiers: { 1: false, 2: false, 3: false } };
    expect(painelHomepage(d, semTiers).semanas.reduce((n, s) => n + s.mapas, 0)).toBe(3);
    expect(painelHomepage(d, { ...semTiers, adversario: 'Farol' }).semanas).toEqual([{ dia: 46027, winPct: 0, mapas: 1 }]);
  });
  it('vários adversários: valem os mapas de qualquer um deles, sem olhar o tier nem maiúscula', () => {
    const f = { porAdversario: true, tiers: { 1: false, 2: false, 3: false } };
    const um = (adversario: string) => bank(painelHomepage(d, { ...f, adversario }))!.scrims;
    const dois = { ...f, adversarios: ['LOBOS', ' Farol ', 'farol'] };
    expect(bank(painelHomepage(d, dois))!.scrims).toBe(um('Lobos') + um('Farol'));
    expect(painelHomepage(d, { ...f, adversarios: ['Farol'] })).toEqual(painelHomepage(d, { ...f, adversario: 'Farol' }));
    // lista vazia ou só com vazios = todos; desligada, a lista não conta
    expect(painelHomepage(d, { ...f, adversarios: ['', ' '] })).toEqual(painelHomepage(d, f));
    expect(painelHomepage(d, { adversarios: ['Farol'] })).toEqual(painelHomepage(d));
  });
  it('datas: os dois dias do filtro contam', () => {
    expect(bank(painelHomepage(d, { inicio: '01/11/26', fim: '2026-01-12' }))?.scrims).toBe(2);
    expect(bank(painelHomepage(d, { fim: '01/05/26' }))?.scrims).toBe(1);
  });
  it('sem nada no filtro, tudo é 0 (e a derrota também, como na planilha)', () => {
    const p = painelHomepage(d, { inicio: '01/01/27' });
    expect(p.lados).toEqual({ defWin: 0, defLoss: 0, atkWin: 0, atkLoss: 0 });
    expect(bank(p)).toMatchObject({ scrims: 0, scrimsPct: 0, winPct: 0 });
  });
  it('a tabela de mapas filtra por tier, mapa, adversário e resultado', () => {
    expect(tabelaDeMapas(d)).toHaveLength(5);
    expect(tabelaDeMapas(d, { mapa: 'bank', resultado: 'T' }).map((m) => m.adversario)).toEqual(['Farol']);
    expect(tabelaDeMapas(d, { tiers: { 1: false, 2: true, 3: true } })).toHaveLength(1);
    expect(tabelaDeMapas(d, { porAdversario: true, adversario: 'Farol' })).toHaveLength(1);
  });
});

describe('Bomb Stats', () => {
  const d = ler(
    [
      { lado: 'Defense', wl: 'w', duelo: 'OPK', quem: 'Brisa', k: '2 F F 1 T T' },
      { lado: 'Defense', wl: 'L', duelo: 'OPD', quem: 'Lume', k: '0 T F ? T F' },
      { lado: 'Defense', wl: '', k: '- F F - F F' },
      { lado: 'Attack', wl: 'W', k: '1 T T 0 F F' },
      { lado: 'Attack', wl: 'w', bomb: '?' },
      { lado: 'Attack', wl: 'w', bomb: '' },
      { lado: 'Attack', wl: 'w', mapa: '' }, // sem mapa: conta, porque a conta é pelo bomb
      { lado: 'Attack', wl: 'l', mapa: 'Border', bomb: '(Border) Customs' },
    ],
    [{ atk: '4x2', def: '5x1' }, { atk: '3x3', def: '3x3', tier: '' }],
  );
  const mapa = (n: string, o = {}) => painelBombStats(d, {}, o).mapas.find((m) => m.mapa === n);

  it('conta por bomb e por lado', () => {
    const b = mapa('Bank');
    const ceo = b?.def.find((l) => l.nome === 'CEO');
    expect(ceo).toEqual({
      bomb: '(Bank) CEO', nome: 'CEO', rounds: 3, roundsComKills: 2, w: 1, l: 1, winPct: 1 / 3, winPctDecididos: 1 / 2, roundsComTrocas: 0,
      jogadores: [
        { jogador: 'Brisa', rating: expect.closeTo(-0.4118 + 0.9366 + 1.1667 / 2 + 0.5909 / 2 + 0.3211 / 2, 10), trocas: 0, mortesSabidas: 0, opk: 1, opd: 0, opkConversao: 1, kills: 2, mortes: 1, kd: 2, kpr: 1, srv: 0.5, kost: 0.5, umContraX: 0, objetivos: 0 },
        { jogador: 'LME', rating: expect.closeTo(-0.4118 + 0.9366 / 2 + 0.5909 / 2 - 0.3029 / 2, 10), trocas: 0, mortesSabidas: 0, opk: 0, opd: 1, opkConversao: 0, kills: 1, mortes: 2, kd: 0.5, kpr: 0.5, srv: 0, kost: 0.5, umContraX: 0, objetivos: 1 },
      ],
      geral: { opk: 1, opd: 1, kills: 3, mortes: 3, kd: 1, umContraX: 0, objetivos: 1 },
    });
    expect(b?.atk.find((l) => l.nome === 'CEO')).toMatchObject({ rounds: 2, w: 2, geral: { kills: 1, objetivos: 1 } });
    expect(b?.semBomb).toEqual({ atk: 2, def: 0 });
    // O mapa sem tier não entra no resumo.
    expect(b?.resumo).toEqual({ scrims: 1, wins: 1, losses: 0, draws: 0, rounds: { total: 5, atk: 2, def: 3 } });
  });
  it('o Customs da Border: 0 como na planilha, ou o certo', () => {
    expect(mapa('Border')?.atk.find((l) => l.nome === 'Customs')).toMatchObject({ rounds: 0, l: 0, naoContados: 1 });
    expect(mapa('Border')?.resumo.rounds.total).toBe(0);
    expect(mapa('Border', semIgual)?.atk.find((l) => l.nome === 'Customs')).toMatchObject({ rounds: 1, l: 1 });
  });
  it('a Villa sai na ordem da aba Bomb Stats', () => {
    expect(mapa('Villa')?.def.map((l) => l.nome)).toEqual(['Basement', 'Kitchen', 'Trophy', 'Maps']);
  });
});

it('% só dos rounds decididos, e a caixinha sem nome deixa de fora a linha sem time', () => {
  const d = ler([{ wl: 'w' }, { wl: 'w' }, { wl: 'l' }, { wl: '' }, { wl: 'w', time: '' }]);
  const ceo = painelBombStats(d, { porAdversario: true }).mapas[0]?.atk.find((l) => l.nome === 'CEO');
  expect(ceo).toMatchObject({ rounds: 4, w: 2, l: 1, winPct: 2 / 4, winPctDecididos: 2 / 3 });
});

describe('Strats Stats', () => {
  const d = ler([
    { strat: 'Plano A', wl: 'w', duelo: 'OPK', quem: 'Lume', k: '0 T F 2 F F' },
    { strat: 'plano  a ', wl: 'l' },
    { strat: 'Plano A', wl: '' },
    { strat: 'escada', wl: 'w' },
    { strat: 'Zebra', wl: 'w', bomb: '(Bank) Basement' },
    { strat: 'Default', wl: 'w', bomb: '?' },
    { strat: '', wl: 'w' },
    { strat: 'Plano A', lado: 'Defense' },
    { strat: 'Plano A', mapa: 'Villa' },
  ]);
  it('junta a mesma jogada sem olhar maiúsculas e ordena por bomb, vezes e nome', () => {
    const p = painelStratsStats(d, { mapa: 'Bank' });
    expect(p.atk.map((l) => [l.bomb, l.strat, l.vezes, l.w, l.l])).toEqual([
      ['(Bank) Basement', 'Zebra', 1, 1, 0], ['(Bank) CEO', 'Plano A', 3, 1, 1], ['(Bank) CEO', 'escada', 1, 1, 0], ['?', 'Default', 1, 1, 0],
    ]);
    expect(p.atk[1]).toMatchObject({ winPct: 1 / 3, lossPct: 1 / 3, winPctDecididos: 1 / 2, geral: { opk: 1, opd: 0, kills: 2, mortes: 1 } });
    expect(p.def).toHaveLength(1);
    expect(p.semStrat).toEqual({ atk: 1, def: 0 });
    // feita 3 vezes, só 1 com kills preenchidas: KPR, SRV e KOST dividem por 1
    expect(p.atk[1]).toMatchObject({ vezes: 3, roundsComKills: 1, jogadores: [{ kills: 0, mortes: 1, kpr: 0, srv: 0, kost: 0 }, { kills: 2, mortes: 0, kpr: 2, srv: 1, kost: 1, opk: 1, opkConversao: 1 }] });
  });
  it('filtra o bomb; "All" e vazio são todos; sem mapa não há nada', () => {
    expect(painelStratsStats(d, { mapa: 'Bank', bomb: '(Bank) CEO' }).atk).toHaveLength(2);
    expect(painelStratsStats(d, { mapa: 'Bank', bomb: 'All' }).atk).toHaveLength(4);
    expect(painelStratsStats(d, {})).toEqual({ def: [], atk: [], semStrat: { atk: 0, def: 0 } });
  });
});

describe('Individual Stats', () => {
  const d = ler([
    { lado: 'Attack', wl: 'W', duelo: 'OPK', quem: 'Brisa', k: '3 F T 0 T F', x: ['TRUE', ''] },
    { lado: 'Attack', wl: 'L', duelo: 'OPK', quem: 'Brisa', k: '1 T F ? T F' },
    { lado: 'Defense', wl: 'L', duelo: 'OPD', quem: 'Brisa', k: '0 T F 1 F T' },
    { lado: 'Defense', wl: 'W', k: '- F F - F F' }, // sem kills: conta em rounds, não nas médias
    { lado: '', wl: 'W' },
    { lado: 'Attack', wl: 'W', mapa: 'Villa', bomb: '', k: '- F F - T F' }, // só a morte marcada já conta como preenchido
    { mapa: 'Not Played', k: '5 F F 5 F F' },
    { mapa: '', k: '5 F F 5 F F' },
  ]);
  const p = painelIndividualStats(d);
  it('total e cada lado', () => {
    expect(p.total.geral).toMatchObject({ rounds: 6, roundsComKills: 4 });
    const brisa = p.total.geral.jogadores[0];
    expect(brisa).toMatchObject({ jogador: 'Brisa', kills: 4, mortes: 2, kd: 2, kpr: 1, srv: 0.5, opk: 2, opd: 1, opkConversao: 0.5, umContraX: 1, objetivos: 1 });
    // matou, fez o objetivo ou saiu vivo em 3 dos 4 rounds com kills; no outro só morreu
    expect(brisa?.kost).toBe(0.75);
    expect(p.total.geral.jogadores[1]).toMatchObject({ kills: 1, mortes: 3, srv: 0.25, kpr: 0.25 });
    expect(p.total.geral.jogadores[1]?.kost).toBe(0.25);
    expect(p.total.atk).toMatchObject({ rounds: 3, roundsComKills: 3 });
    expect(p.total.def).toMatchObject({ rounds: 2, roundsComKills: 1 });
    expect(p.total.atk.jogadores[0]?.kost).toBe(1);
  });
  it('cada mapa, com zeros onde não há round', () => {
    expect(p.mapas).toHaveLength(10);
    expect(p.mapas.find((m) => m.mapa === 'Villa')?.atk).toMatchObject({ rounds: 1, roundsComKills: 1 });
    expect(p.mapas.find((m) => m.mapa === 'Kafe')?.geral.jogadores[0]).toEqual({
      jogador: 'Brisa', rating: 0, trocas: 0, mortesSabidas: 0, kills: 0, mortes: 0, kd: 0, kpr: 0, srv: 0, kost: 0, opk: 0, opd: 0, opkConversao: 0, umContraX: 0, objetivos: 0,
    });
  });
});

describe('Round Tracker', () => {
  const d = ler([
    { n: '1', strat: 'Plano A', wl: 'w', url: 'https://video.exemplo/1' },
    { n: '2', strat: 'plano a', wl: 'L', lado: 'Defense', tier: '' },
    { n: '1', dia: '01/09/26', time: 'Farol', mapa: 'Villa', bomb: '(Villa) Maps', strat: 'escada', wl: 'w' },
    { n: '3', bomb: '' },
    { n: '12', mapa: 'Not Played', bomb: 'Not Played', lado: 'Not Played', wl: 'Not Played', strat: 'Not Played' },
    { time: '', bomb: '(Bank) CEO' },
  ]);
  const numeros = (f = {}) => painelRoundTracker(d, f).rounds.map((r) => `${r.adversario} ${r.numero}`);
  it('dia mais novo em cima; dentro do dia, a ordem da planilha; sem bomb ou sem time não aparece', () => {
    expect(numeros()).toEqual(['Farol 1', 'Lobos 1', 'Lobos 2', 'Lobos 12']);
    const r = painelRoundTracker(d).rounds;
    expect(r[1]).toEqual({
      linha: 2, dia: 46027, adversario: 'Lobos', numero: 1, mapa: 'Bank', situacao: 'normal', lado: 'atk', bomb: '(Bank) CEO', strat: 'Plano A',
      wl: 'W', url: 'https://video.exemplo/1',
    });
    expect(r[3]).toMatchObject({ situacao: 'nao-jogado', wl: 'NOT PLAYED', lado: null });
  });
  it('filtros', () => {
    expect(numeros({ mapa: 'All', lado: 'def' })).toEqual(['Lobos 2']);
    expect(numeros({ strat: 'Plano A' })).toEqual(['Lobos 1', 'Lobos 2']);
    expect(numeros({ bomb: '(Villa) Maps' })).toEqual(['Farol 1']);
    expect(numeros({ porAdversario: true, adversario: 'All' })).toHaveLength(4);
    expect(numeros({ porAdversario: true, adversario: 'farol' })).toEqual(['Farol 1']);
    expect(numeros({ porAdversario: false, adversario: 'farol' })).toHaveLength(4);
    expect(numeros({ porAdversario: true, adversarios: ['farol'] })).toEqual(['Farol 1']);
    expect(numeros({ porAdversario: true, adversarios: ['farol', 'Lobos'] })).toHaveLength(4);
    expect(numeros({ porAdversario: false, adversarios: ['farol'] })).toHaveLength(4);
    expect(numeros({ inicio: '01/06/26' })).toEqual(['Farol 1']);
  });
  it('a lista de jogadas segue os outros filtros', () => {
    expect(stratsDisponiveis(d, { strat: 'escada' })).toEqual(['escada', 'Not Played', 'Plano A']);
    expect(stratsDisponiveis(d, { mapa: 'Villa' })).toEqual(['escada']);
  });
});

describe('listas dos filtros', () => {
  const d = ler([{ mapa: 'Atlantis', bomb: '(Atlantis) Torre' }], [{ time: 'Farol', dia: '02/01/26' }, { time: 'Lobos' }, { time: 'farol' }]);
  it('adversários do período, na ordem da planilha', () => {
    expect(adversariosDoPeriodo(d)).toEqual(['Farol', 'Lobos']);
    expect(adversariosDoPeriodo(d, { fim: '01/31/26' })).toEqual(['Lobos', 'farol']);
  });
  it('mapa novo entra sozinho no fim da lista e nos painéis', () => {
    const novo = mapasEBombs(d).at(-1);
    expect(novo).toMatchObject({ nome: 'Atlantis', bombs: ['(Atlantis) Torre'], naHomepage: false });
    expect(painelBombStats(d).mapas.at(-1)).toMatchObject({ mapa: 'Atlantis', atk: [{ nome: 'Torre', rounds: 1 }] });
    expect(painelIndividualStats(d).mapas.at(-1)).toMatchObject({ mapa: 'Atlantis', geral: { rounds: 1 } });
  });
  it('o primeiro e o último dia', () => {
    expect(periodoDosDados(d)).toEqual({ inicio: 46027, fim: 46054 });
    expect(periodoDosDados(ler([]))).toBeNull();
  });
});

it('filtro estranho nunca dá erro: data pela metade vale como vazia, nome que não existe dá zeros', () => {
  const d = ler([{ wl: 'w', k: '1 F F 0 F F' }], [{ atk: '4x2', def: '3x3' }]);
  const todas = (f: object) => [
    painelHomepage(d, f), painelBombStats(d, f), painelIndividualStats(d, f), painelStratsStats(d, f), painelRoundTracker(d, f), painelRelogio(d, f),
  ];
  expect(todas({ inicio: '2026-1', fim: 'xx' })).toEqual(todas({}));
  expect(todas({ inicio: null, fim: undefined, mapa: '', bomb: 'All', lado: '' })).toEqual(todas({}));
  for (const f of [{ mapa: 'Nada', bomb: 'Nada' }, { porAdversario: true, adversario: 'Ninguém' }, { inicio: 46050, fim: 46000 }, { tiers: {} }]) {
    expect(JSON.stringify(todas(f))).not.toMatch(/NaN|undefined|Infinity/);
  }
  expect(painelHomepage(d, { porAdversario: true, adversario: 'Ninguém' }).totais.total).toBe(0);
  const vazio = ler([]);
  expect([painelHomepage(vazio), painelBombStats(vazio), painelIndividualStats(vazio), painelRelogio(vazio)]).toHaveLength(4);
});
