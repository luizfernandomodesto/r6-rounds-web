import { describe, expect, it } from 'vitest';
import { gerar } from '../fixtures/gerador/gerador.ts';
import { lerPlanilha, qualAba, roundsDeCadaMapa, type Dados, type Tabela } from '../src/index.ts';
import { homepage, ler, linha, TITULOS } from './apoio.ts';

const semAvisos = (d: Dados): unknown => ({ ...d, avisos: null });
const codigos = (d: Dados): string[] => d.avisos.map((a) => a.codigo);

describe('de onde vêm as colunas e os jogadores', () => {
  it('acha a aba pelo nome de hoje, pelo novo e pelo antigo', () => {
    expect(qualAba('Dados das Taticas')).toBe('rounds');
    expect(qualAba('Round Data')).toBe('rounds');
    expect(qualAba('(Scrim) Homepage')).toBe('mapas');
    expect(qualAba('Homepage')).toBe('mapas');
    expect(qualAba('Kill Timings')).toBe('eventos');
    expect(qualAba('Relógio das kills')).toBe('eventos');
    expect(qualAba('(Scrim) Bomb Stats')).toBeNull();
  });
  it('os jogadores saem dos títulos, e o nome do título OP vira apelido', () => {
    const d = ler([{ duelo: 'OPK', quem: 'Lume', k: '0 F F 1 F F' }]);
    expect(d.jogadores).toEqual([{ nome: 'Brisa', apelidos: [] }, { nome: 'LME', apelidos: ['Lume'] }]);
    expect(d.rounds[0]?.duelista).toBe(1);
  });
  it('títulos em português dão os mesmos dados', () => {
    const op = { semente: 3, mapas: 24, comRelogio: 0.5 } as const;
    expect(semAvisos(lerPlanilha(gerar({ ...op, titulos: 'portugues' }).abas))).toEqual(semAvisos(lerPlanilha(gerar(op).abas)));
  });
  it('texto mostrado e valores crus dão os mesmos dados', () => {
    const op = { semente: 4, mapas: 24, comRelogio: 0.5 } as const;
    expect(lerPlanilha(gerar({ ...op, formato: 'valores' }).abas)).toEqual(lerPlanilha(gerar(op).abas));
  });
  it('colunas em outra ordem dão os mesmos dados', () => {
    const { abas } = gerar({ semente: 5, mapas: 12 });
    const rounds = abas['Dados das Taticas'];
    const virada = rounds.map((l) => [...l].reverse());
    // Os jogadores viram de ordem junto com as colunas; o resto não muda.
    const a = lerPlanilha(abas);
    const b = lerPlanilha({ ...abas, 'Dados das Taticas': virada });
    expect(b.jogadores.map((j) => j.nome)).toEqual(a.jogadores.map((j) => j.nome).reverse());
    expect(b.rounds.map((r) => [...r.kills].reverse())).toEqual(a.rounds.map((r) => r.kills));
    expect(b.rounds.map((r) => r.bomb)).toEqual(a.rounds.map((r) => r.bomb));
  });
  it('a linha dos títulos pode vir com painéis em cima, ou a aba pode começar nela', () => {
    const { abas } = gerar({ semente: 6, mapas: 12 });
    const inteira = lerPlanilha(abas);
    const cortada = lerPlanilha({ ...abas, '(Scrim) Homepage': { linhas: abas['(Scrim) Homepage'].slice(49), primeiraLinha: 50 } });
    expect(cortada).toEqual(inteira);
    expect(inteira.mapas[0]?.linha).toBe(51);
  });
});

describe('o que é estranho vira aviso, nunca erro', () => {
  it('sem aba nenhuma', () => {
    const d = lerPlanilha({});
    expect(codigos(d)).toEqual(['aba-faltando', 'aba-faltando', 'aba-faltando']);
    expect(d.rounds).toEqual([]);
  });
  it('aba vazia ou sem títulos', () => {
    const d = lerPlanilha({ rounds: [], mapas: [['oi']], eventos: [[]] });
    expect(codigos(d)).toEqual(['titulos-faltando', 'titulos-faltando', 'titulos-faltando']);
  });
  it('coluna que falta', () => {
    const i = TITULOS.indexOf('Side');
    const tira = <T>(l: readonly T[]): T[] => l.filter((_, n) => n !== i);
    const d = lerPlanilha({ rounds: [tira(TITULOS), tira(linha({ wl: 'w' }))], mapas: homepage([]), eventos: [] });
    const a = d.avisos.find((x) => x.codigo === 'coluna-faltando');
    expect(a?.nivel).toBe('erro');
    expect(a?.texto.pt).toContain('"Side"');
    expect(a?.texto.en).toContain('"Side"');
    expect(d.rounds[0]).toMatchObject({ lado: null, resultado: 'W' });
  });
  it('conta as esquisitices e diz em que linhas estão', () => {
    const d = ler([
      { time: 'Lobos\t' }, { tier: '' }, { mapa: '' }, { dia: 'ontem' }, { duelo: 'OPK', quem: 'Fulano' }, { mapa: 'Atlantis' },
      { bomb: '(Bank) Telhado' }, { mapa: 'Not in the VOD', bomb: 'Not in the VOD', tier: 'Not in the VOD', dia: 'Not in the VOD', quem: 'Not in the VOD' },
      { mapa: 'Not Played', bomb: 'Not Played', quem: 'Not Played' }, { wl: 'REMAKE' },
    ], [{ atk: '4x2', def: '3x3', total: '5x7' }, { def: '' }]);
    const porCodigo = Object.fromEntries(d.avisos.map((a) => [`${a.aba}:${a.codigo}`, a.linhas]));
    expect(porCodigo).toEqual({
      'rounds:nome-com-sobra': [2], 'rounds:sem-tier': [3], 'rounds:sem-mapa': [4], 'rounds:dia-ilegivel': [5],
      'rounds:jogador-desconhecido': [6], 'rounds:mapa-desconhecido': [7], 'rounds:bomb-desconhecida': [8],
      'rounds:fora-do-vod': [9], 'rounds:nao-jogado': [10], 'mapas:placar-nao-confere': [3], 'mapas:sem-placar': [4],
    });
    expect(d.rounds.at(-1)).toMatchObject({ resultado: null, wl: 'REMAKE' });
    for (const a of d.avisos) {
      expect(a.texto.pt).not.toBe('');
      expect(a.texto.en).not.toBe('');
    }
  });
  it('bloco em branco do fim não vira round', () => {
    const { abas } = gerar({ semente: 7, mapas: 3, esquisitices: false });
    const d = lerPlanilha(abas);
    expect(d.rounds).toHaveLength(36);
    expect(d.avisos).toEqual([]);
  });
  it('valor solto embaixo da tabela não vira round, mapa nem evento, e não muda nenhum número', () => {
    const { abas } = gerar({ semente: 7, mapas: 3, esquisitices: false });
    const solta = (coluna: number, valor: string): string[] => Array.from({ length: 12 }, (_, i) => (i === coluna ? valor : ''));
    const comSolta = (aba: Tabela): Tabela => [...aba, ...Array.from({ length: 12 }, (_, c) => solta(c, '4711'))];
    const sujas = { ...abas, '(Scrim) Homepage': comSolta(abas['(Scrim) Homepage']), 'Kill Timings': [...abas['Kill Timings'], solta(0, '4711')] };
    expect(lerPlanilha(sujas)).toEqual(lerPlanilha(abas));
    // o mesmo em Round Data, em cada coluna que há
    const limpa = lerPlanilha(abas);
    const dosRounds = abas['Dados das Taticas'];
    const largura = Math.max(...dosRounds.map((l) => l.length));
    expect(largura).toBeGreaterThan(40);
    for (let c = 0; c < largura; c++) {
      const solto = Array.from({ length: largura }, (_, i) => (i === c ? '4711' : 'FALSE'));
      expect(lerPlanilha({ ...abas, 'Dados das Taticas': [...dosRounds, solto] }), `coluna ${c}`).toEqual(limpa);
    }
    // com mais alguma coisa escrita é um round incompleto: continua aparecendo, com o aviso
    expect(ler([{ time: '', dia: '', mapa: '' }]).rounds).toHaveLength(1);
    expect(ler([{ mapa: 'Not in the VOD', time: '', tier: '', bomb: '', lado: '', dia: '' }]).rounds).toHaveLength(1);
    const soTime = { mapa: '', tier: '', bomb: '', lado: '', dia: '' };
    expect(ler([{ ...soTime, url: 'https://youtu.be/exemplo' }]).rounds).toHaveLength(1);
    expect(ler([soTime]).rounds).toEqual([]);
  });
  it('mapa só com o time ou só com o mapa, mas com link, resultado ou tier, continua aparecendo', () => {
    const { abas } = gerar({ semente: 7, mapas: 3, esquisitices: false });
    const cabeca = homepage([])[1]!;
    const mais = (celulas: Record<string, string>) => lerPlanilha({ ...abas, '(Scrim) Homepage': [...homepage([{}]), cabeca.map((t) => celulas[String(t).trim()] ?? '')] }).mapas.slice(1);
    const link = 'https://www.youtube.com/watch?v=exemplo';
    expect(mais({ TEAM: 'Timeco', 'VOD LINK': link })).toMatchObject([{ adversario: 'Timeco', link }]);
    expect(mais({ MAP: 'Bank', 'VOD LINK': link, RESULT: '7x5', Tier: '1' })).toMatchObject([{ mapa: 'Bank', link }]);
    expect(mais({ TEAM: 'Timeco', Tier: '1' })).toHaveLength(1);
    for (const coluna of ['DAY', 'TEAM', 'MAP', 'ATK', 'DEF', 'RESULT', 'VOD LINK']) expect(mais({ [coluna]: '4711' }), coluna).toEqual([]);
  });
  it('tudo vira JSON e volta igual', () => {
    const d = lerPlanilha(gerar({ semente: 8, mapas: 12, comRelogio: 1 }).abas);
    expect(JSON.parse(JSON.stringify(d))).toEqual(d);
  });
});

describe('a tabela de mapas', () => {
  it('lê placar, resultado e os 12 bans, com ou sem as colunas dos ícones', () => {
    const [m] = ler([], [{ atk: '4x2', def: '1x5', total: '5x7' }]).mapas;
    expect(m).toMatchObject({
      atk: { nos: 4, eles: 2 }, def: { nos: 1, eles: 5 }, resultado: 'L', placarConfere: true, link: '',
      bansAtk: { nossos: ['kai', 'mir', 'aza'], deles: ['ace', 'the', '-'] },
      bansDef: { nossos: ['sna', 'mon', '?'], deles: ['ban', 'smo', 'wam'] },
    });
    const comIcones = lerPlanilha(gerar({ semente: 9, mapas: 2, esquisitices: false }).abas).mapas[0];
    for (const b of [comIcones?.bansAtk, comIcones?.bansDef]) {
      expect([...(b?.nossos ?? []), ...(b?.deles ?? [])].every((x) => /^[a-z]{3}$/.test(x))).toBe(true);
    }
  });
  it('o W/L sai da soma das metades, não do RESULT escrito', () => {
    const d = ler([], [{ atk: '4x2', def: '4x2', total: '4x8' }, { atk: '3x3', def: '3x3', total: '6x6' }]);
    expect(d.mapas.map((m) => [m.resultado, m.placarConfere])).toEqual([['W', false], ['T', true]]);
  });
  it('liga cada mapa aos rounds dele, até o mesmo mapa duas vezes no dia', () => {
    const bloco = (wl: string) => [1, 2, 3].map((n) => ({ n: String(n), wl }));
    const d = ler([...bloco('w'), ...bloco('l')], [{ atk: '0x3', def: '0x0' }, { atk: '3x0', def: '0x0' }, { mapa: 'Villa' }]);
    expect(roundsDeCadaMapa(d)).toEqual([[3, 4, 5], [0, 1, 2], []]);
  });
});
