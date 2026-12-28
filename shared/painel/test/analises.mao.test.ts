/** Casos escritos à mão: ordem, empates, contas que não fecham, troca, último vivo. Tudo inventado. */
import { describe, expect, it } from 'vitest';
import {
  JANELA_DE_TROCA,
  anexarOponentes,
  coberturaDosDados,
  eventosPorRound,
  linhaDoTempo,
  listaDeDuelos,
  painelSituacao,
  painelUltimoVivo,
  pontoNoMapa,
  type LinhaDoTempo,
} from '../src/analises/index.ts';
import { lerPlanilha, painelIndividualStats, type Celula, type Dados, type Tabela } from '../src/index.ts';

const NOMES = ['Brisa', 'Lume', 'Trovoada', 'Cometa', 'Pinguim'];
const V = 'https://www.youtube.com/watch?v=abcdefghijk&t=';

interface Round {
  lado?: 'Attack' | 'Defense';
  wl?: 'W' | 'L';
  kills?: (number | '?')[];
  mortes?: number[];
  objetivo?: number[];
  duelo?: string;
  quem?: string;
  url?: string;
  n?: number;
  /** Kill Timings: [jogador, tipo, relogio, posPlant, segundo do vídeo, adversário] */
  eventos?: (string | number)[][];
}

function montar(rounds: Round[], comOponente = false): Dados {
  const titulos = [
    'Team Name', 'Round URL', 'Round \nNumber', 'Tier', 'Map', 'Bomb', 'Side', 'Strat', 'W OR L', 'Date', 'OPK OR \nOPD', 'Player',
    ...NOMES.flatMap((n) => [`${n}\nKills`, `${n}\nDied`, `${n}\nObjective`]),
  ];
  const linhas: Celula[][] = [titulos];
  const eventos: Celula[][] = [
    ['Date', 'Team', 'Map', 'Round', 'Side', 'W/L', 'Bomb', 'Player', 'Event', ...(comOponente ? ['Opponent'] : []), 'Clock', 'Post-plant', 'Link'],
  ];
  rounds.forEach((r, i) => {
    const n = String(r.n ?? i + 1);
    const lado = r.lado ?? 'Attack';
    const wl = r.wl ?? 'W';
    const kills = r.kills ?? contar(r, 'Kill');
    const mortes = r.mortes ?? contar(r, 'Died').map((x) => Math.min(1, x));
    linhas.push([
      'Lobos', r.url ?? `${V}${1000 * (i + 1)}s`, n, '1', 'Bank', '(Bank) CEO', lado, '', wl, '01/05/26', r.duelo ?? '', r.quem ?? '',
      ...NOMES.flatMap((_, p) => [String(kills[p]), mortes[p] ? 'TRUE' : 'FALSE', r.objetivo?.[p] ? 'TRUE' : 'FALSE']),
    ]);
    for (const [quem, tipo, relogio = '', pos = '', seg = '', oponente = ''] of r.eventos ?? []) {
      eventos.push([
        '01/05/26', 'Lobos', 'Bank', n, lado, wl, '(Bank) CEO', quem, tipo, ...(comOponente ? [oponente] : []), relogio, pos,
        seg === '' ? (r.url ?? `${V}${1000 * (i + 1)}s`) : `${V}${seg}s`,
      ]);
    }
  });
  const abas = { 'Dados das Taticas': linhas as Tabela, 'Kill Timings': eventos as Tabela };
  return anexarOponentes(lerPlanilha(abas), abas);
}

function contar(r: Round, tipo: string): number[] {
  return NOMES.map((n) => (r.eventos ?? []).filter((e) => e[0] === n && e[1] === tipo).length);
}

/** "Brisa Kill 5v5 igual" para cada kill e morte, na ordem. */
const resumo = (l: LinhaDoTempo): string[] =>
  l.lances.filter((x) => x.tipo !== 'plant').map((x) => `${x.quem} ${x.tipo} ${x.nos ?? '?'}v${x.eles ?? '?'} ${x.situacao ?? '?'}`);

const primeira = (d: Dados): LinhaDoTempo => linhaDoTempo(d, 0);

describe('ordem e vivos', () => {
  const eventos = [
    // fora de ordem de propósito
    ['Lume', 'Died', '', '0:08'],
    ['Brisa', 'Kill', '2:40'],
    ['Cometa', 'Kill', '', '0:03'],
    ['Pinguim', 'Plant', '0:40'],
    ['Brisa', 'Died', '0:45'],
    ['Lume', 'Kill', '1:10'],
  ];
  const d = montar([{ eventos, objetivo: [0, 0, 0, 0, 1] }]);

  it('relógio desce antes do plant e o tempo sobe depois dele', () => {
    const l = primeira(d);
    expect(l.ordem).toBe(true);
    expect(l.contagem).toBe(true);
    expect(l.relogioDoPlant).toBe(40);
    expect(l.lances.map((x) => `${x.quem} ${x.tipo}`)).toEqual(['Brisa kill', 'Lume kill', 'Brisa morte', 'Pinguim plant', 'Cometa kill', 'Lume morte']);
    expect(resumo(l)).toEqual([
      'Brisa kill 5v5 igual',
      'Lume kill 5v4 vantagem',
      'Brisa morte 5v3 vantagem',
      'Cometa kill 4v3 vantagem',
      'Lume morte 4v2 vantagem',
    ]);
    expect(l.lances[0]?.primeiro).toBe(true);
    expect(l.lances.filter((x) => x.primeiro)).toHaveLength(1);
    expect(l.lances.find((x) => x.tipo === 'plant')).toMatchObject({ nos: 4, eles: 3 });
  });

  it('pontos do mapa de duelos: segundos desde o começo e diferença de vivos', () => {
    const pontos = listaDeDuelos(d).map(pontoNoMapa);
    expect(pontos).toEqual([
      { x: 20, y: 0, depoisDoPlant: false },
      { x: 110, y: 1, depoisDoPlant: false },
      { x: 135, y: 2, depoisDoPlant: false },
      { x: 183, y: 1, depoisDoPlant: true },
      { x: 188, y: 2, depoisDoPlant: true },
    ]);
  });

  it('a situação soma por jogador e pelo time', () => {
    const s = painelSituacao(d);
    expect(s.cobertura).toEqual({ rounds: 1, usados: 1, motivos: {} });
    expect(s.time).toEqual({ vantagem: { kills: 2, mortes: 2 }, igual: { kills: 1, mortes: 0 }, desvantagem: { kills: 0, mortes: 0 } });
    expect(s.jogadores[1]).toMatchObject({ jogador: 'Lume', vantagem: { kills: 1, mortes: 1 }, igual: { kills: 0, mortes: 0 } });
  });
});

describe('mesmo segundo', () => {
  const troca = (segKill: number | '', segMorte: number | ''): Dados =>
    montar([{ wl: 'L', eventos: [['Lume', 'Died', '2:00', '', segMorte], ['Brisa', 'Kill', '2:00', '', segKill]] }]);

  it('sem como saber a ordem, o que mudaria fica vazio', () => {
    const l = primeira(troca('', ''));
    expect(l.ordem).toBe(true);
    expect(resumo(l)).toEqual(['Lume morte ?v? ?', 'Brisa kill ?v? ?']);
    expect(l.lances.some((x) => x.primeiro)).toBe(false);
    expect(painelSituacao(troca('', '')).semSituacao).toBe(2);
  });

  it('o momento do link desempata', () => {
    expect(resumo(primeira(troca(1100, 1101)))).toEqual(['Brisa kill 5v5 igual', 'Lume morte 5v4 vantagem']);
    expect(resumo(primeira(troca(1101, 1100)))).toEqual(['Lume morte 5v5 igual', 'Brisa kill 4v5 desvantagem']);
  });

  it('a situação que não muda com a ordem é mantida; os números, não', () => {
    const d = montar([{ eventos: [['Brisa', 'Kill', '2:30'], ['Brisa', 'Kill', '2:20'], ['Brisa', 'Kill', '2:10'], ['Lume', 'Died', '1:00'], ['Cometa', 'Kill', '1:00']], wl: 'L', lado: 'Defense' }]);
    const l = primeira(d);
    expect(resumo(l).slice(3)).toEqual(['Lume morte ?v? vantagem', 'Cometa kill ?v? vantagem']);
  });

  it('duas kills do mesmo jogador no mesmo segundo têm ordem de sobra', () => {
    const d = montar([{ wl: 'L', lado: 'Defense', eventos: [['Brisa', 'Kill', '2:00'], ['Brisa', 'Kill', '2:00']] }]);
    expect(resumo(primeira(d))).toEqual(['Brisa kill 5v5 igual', 'Brisa kill 5v4 vantagem']);
  });
});

describe('rounds que ficam de fora', () => {
  const motivos = (r: Round): string[] => primeira(montar([r])).motivos;

  it('falta a hora de alguém', () => {
    expect(motivos({ lado: 'Defense', eventos: [['Brisa', 'Kill', '2:00'], ['Lume', 'Kill', '?']] })).toEqual(['hora-faltando']);
  });

  it('hora de antes do plant menor que a do plant', () => {
    expect(motivos({ objetivo: [1, 0, 0, 0, 0], eventos: [['Brisa', 'Plant', '0:50'], ['Lume', 'Kill', '0:30']] })).toEqual(['hora-fora-de-ordem']);
  });

  it('atacante que ganha sem plantar e sem matar os cinco: alguém morreu sem a gente ver', () => {
    const quatro = ['Brisa', 'Lume', 'Trovoada', 'Cometa'].map((n, i) => [n, 'Kill', `1:0${i}`]);
    expect(motivos({ eventos: quatro })).toEqual(['conta-nao-fecha']);
    // com o nosso plant, ganhar com quatro é normal
    expect(motivos({ eventos: quatro, objetivo: [0, 0, 1, 0, 0] })).toEqual([]);
    // na defesa o tempo acaba: também é normal
    expect(motivos({ eventos: quatro, lado: 'Defense' })).toEqual([]);
  });

  it('ganhar com os cinco mortos só atacando com plant; matar os cinco e perder só defendendo', () => {
    const mortos = NOMES.map((n, i) => [n, 'Died', `1:0${i}`]);
    expect(motivos({ lado: 'Defense', eventos: mortos })).toEqual(['conta-nao-fecha']);
    expect(motivos({ eventos: mortos })).toEqual(['conta-nao-fecha']);
    expect(motivos({ eventos: mortos, objetivo: [1, 0, 0, 0, 0] })).toEqual([]);
    const cinco = NOMES.map((n, i) => [n, 'Kill', `1:0${i}`]);
    expect(motivos({ wl: 'L', eventos: cinco })).toEqual(['conta-nao-fecha']);
    expect(motivos({ wl: 'L', lado: 'Defense', eventos: cinco })).toEqual([]);
  });

  it('linhas que não batem com a aba dos rounds, round sem linhas, kills "?" e round vazio', () => {
    expect(motivos({ lado: 'Defense', kills: [2, 0, 0, 0, 0], eventos: [['Brisa', 'Kill', '2:00']] })).toEqual(['contagem-nao-bate']);
    expect(motivos({ lado: 'Defense', kills: [2, 0, 0, 0, 0] })).toEqual(['sem-eventos']);
    expect(motivos({ lado: 'Defense', kills: ['?', 0, 0, 0, 0] })).toEqual(['kills-desconhecidas']);
    // defesa ganha no tempo, sem ninguém matar nem morrer: não há linha nenhuma, e está certo
    const parado = montar([{ lado: 'Defense', kills: [0, 0, 0, 0, 0], mortes: [0, 0, 0, 0, 0] }]);
    expect(primeira(parado).motivos).toEqual([]);
    expect(coberturaDosDados(parado)).toMatchObject({ rounds: 1, comKills: 1, comSituacao: 1 });
  });

  it('sem kills preenchidas o round não entra em nada', () => {
    const d = montar([{ eventos: [] }]);
    d.rounds[0]!.kills = [null, null, null, null, null];
    expect(primeira(d).motivos).toEqual(['sem-kills']);
    expect(painelSituacao(d).cobertura).toEqual({ rounds: 0, usados: 0, motivos: {} });
  });
});

describe('troca', () => {
  /** Lume morre para o Rival Um às 2:00; depois, a kill da Brisa em `vitima`. */
  const morteEKill = (vitima: string, quando = '1:56', matador = 'Rival Um', comNomes = true): Dados =>
    montar([{ wl: 'L', lado: 'Defense', eventos: [['Lume', 'Died', '2:00', '', 1105, matador], ['Brisa', 'Kill', quando, '', 1109, vitima]] }], comNomes);
  const lume = (d: Dados) => painelIndividualStats(d).total.geral.jogadores[1]!;
  const comTrocas = (d: Dados) => painelIndividualStats(d).total.geral.roundsComTrocas;

  it('só vale matar quem matou, sem olhar maiúsculas', () => {
    expect(lume(morteEKill('Rival Um'))).toMatchObject({ mortes: 1, trocas: 1, kost: 1 });
    expect(lume(morteEKill('RIVAL UM'))).toMatchObject({ trocas: 1 });
    expect(lume(morteEKill('Rival Dois'))).toMatchObject({ mortes: 1, trocas: 0, kost: 0 });
    expect(comTrocas(morteEKill('Rival Dois'))).toBe(1);
  });

  it('a troca é de quem morreu, e não de quem vingou', () => {
    expect(painelIndividualStats(morteEKill('Rival Um')).total.geral.jogadores[0]).toMatchObject({ kills: 1, trocas: 0 });
  });

  it('vale até o limite, e no mesmo segundo também; a kill de antes da morte, não', () => {
    expect(JANELA_DE_TROCA).toBe(7);
    expect(['2:00', '1:53', '1:52', '2:01'].map((quando) => lume(morteEKill('Rival Um', quando)).trocas)).toEqual([1, 1, 0, 0]);
  });

  it('fogo amigo e morte sem ninguém não têm troca', () => {
    expect(lume(morteEKill('Rival Um', '1:56', 'TK'))).toMatchObject({ trocas: 0, kost: 0 });
    expect(lume(morteEKill('TK', '1:56', 'TK')).trocas).toBe(0);
    expect(lume(morteEKill('Rival Um', '1:56', '')).trocas).toBe(0);
    expect(comTrocas(morteEKill('Rival Um', '1:56', ''))).toBe(1);
  });

  it('quem mata o próprio matador no mesmo segundo não trocou a morte dele', () => {
    const d = montar([{ wl: 'L', eventos: [['Lume', 'Died', '2:00', '', 1105, 'Rival Um'], ['Lume', 'Kill', '2:00', '', 1105, 'Rival Um']] }], true);
    expect(lume(d)).toMatchObject({ kills: 1, mortes: 1, trocas: 0 });
  });

  it('sem o nome dos adversários não há troca, e o round fica fora da conta dela', () => {
    for (const d of [morteEKill('', '1:56', '', true), morteEKill('', '1:56', '', false)]) {
      expect(lume(d)).toMatchObject({ mortes: 1, trocas: 0, kost: 0 });
      expect(painelIndividualStats(d).total.geral).toMatchObject({ roundsComKills: 1, roundsComTrocas: 0 });
    }
  });

  it('"?" no lugar do nome: a morte fica sem resposta, e não como "não trocada"', () => {
    const semResposta = { mortes: 1, trocas: 0, mortesSabidas: 0 };
    // quem matou não foi lido; ou a vítima da nossa kill, na janela
    for (const d of [morteEKill('Rival Um', '1:56', '?'), morteEKill('?')]) {
      expect(lume(d)).toMatchObject(semResposta);
      expect(comTrocas(d)).toBe(0);
    }
    // fora da janela, a kill sem nome não muda nada
    expect(lume(morteEKill('?', '1:40'))).toMatchObject({ mortes: 1, trocas: 0, mortesSabidas: 1 });
    // a troca vista vale, mesmo com outra kill sem nome perto
    const d = montar([{ wl: 'L', eventos: [['Lume', 'Died', '2:00', '', 1105, 'Rival Um'], ['Brisa', 'Kill', '1:58', '', 1107, '?'], ['Brisa', 'Kill', '1:56', '', 1109, 'Rival Um']] }], true);
    expect(lume(d)).toMatchObject({ trocas: 1, mortesSabidas: 1 });
  });

  it('num round sem nome nenhum, nem o de quem não morreu conta como round com nomes', () => {
    const d = montar([{ lado: 'Defense', eventos: [['Brisa', 'Kill', '2:00', '', 1105, '']] }], true);
    expect(painelIndividualStats(d).total.geral).toMatchObject({ roundsComKills: 1, roundsComTrocas: 0 });
  });

  it('a troca passa do plant para o depois do plant', () => {
    const comKill = (depois: string, objetivo = [0, 0, 0, 0, 1]) =>
      montar([{ wl: 'L', objetivo, eventos: [...(objetivo[4] ? [['Pinguim', 'Plant', '0:30']] : []), ['Lume', 'Died', '0:33', '', '', 'Rival Um'], ['Brisa', 'Kill', '', depois, '', 'Rival Um']] }], true);
    // morreu com 3 s antes do plant: a kill 4 s depois dele são 7 s, e 5 s depois são 8
    expect(lume(comKill('0:04')).trocas).toBe(1);
    expect(lume(comKill('0:05')).trocas).toBe(0);
    // sem a hora do plant, não dá para saber
    const semPlant = comKill('0:02', [0, 0, 0, 0, 0]);
    expect([lume(semPlant).trocas, comTrocas(semPlant)]).toEqual([0, 0]);
  });
});

describe('último vivo', () => {
  const quatro = ['Brisa', 'Lume', 'Trovoada', 'Cometa'].map((n, i) => [n, 'Died', `1:0${9 - i}`]);

  it('com quatro mortes é quem sobrou, sem precisar de relógio', () => {
    const d = montar([{ wl: 'L', eventos: quatro.map(([n, t]) => [n!, t!]) }]);
    const u = painelUltimoVivo(d);
    expect(u).toMatchObject({ rounds: 1, comUmOuNenhum: 1, semSaber: 0 });
    expect(u.jogadores[4]).toMatchObject({ jogador: 'Pinguim', vezes: 1, parte: 1, perdidos: 1, sobreviveuEPerdeu: 1, semKill: 1 });
    expect(u.jogadores[4]?.killsSozinho).toEqual({ quantos: 0, media: null });
  });

  it('kills depois de ficar sozinho', () => {
    const d = montar([{ wl: 'L', lado: 'Defense', eventos: [...quatro, ['Pinguim', 'Kill', '1:30'], ['Pinguim', 'Kill', '0:50'], ['Pinguim', 'Kill', '0:40']] }]);
    expect(painelUltimoVivo(d).jogadores[4]?.killsSozinho).toEqual({ quantos: 1, media: 2 });
  });

  it('sem relógio nos rounds de cinco mortes, o certo é quem sobreviveu sozinho e o resultado do time', () => {
    const semHora = [...quatro, ['Pinguim', 'Died']];
    const u = painelUltimoVivo(
      montar([
        { n: 1, wl: 'W', eventos: quatro },
        { n: 2, wl: 'L', eventos: semHora },
        { n: 3, wl: 'L', eventos: semHora },
        { n: 4, wl: 'L', eventos: quatro },
      ]),
    );
    expect(u).toMatchObject({ comUmOuNenhum: 4, semSaber: 2, ganhos: 1, perdidos: 3 });
    // "1 de 2 como último vivo" pareceria metade; o time ganhou 1 de 4
    expect(u.jogadores[4]).toMatchObject({ vezes: 2, ganhos: 1, sobreviveuSozinho: 2, sobreviveuEPerdeu: 1 });
  });

  it('com cinco mortes é o último a morrer, e precisa da hora', () => {
    const cinco = [...quatro, ['Pinguim', 'Died', '0:30']];
    expect(painelUltimoVivo(montar([{ wl: 'L', eventos: cinco }])).jogadores[4]).toMatchObject({ vezes: 1, sobreviveuEPerdeu: 0 });
    const semHora = [...quatro, ['Pinguim', 'Died']];
    expect(painelUltimoVivo(montar([{ wl: 'L', eventos: semHora }]))).toMatchObject({ comUmOuNenhum: 1, semSaber: 1 });
    const empate = [...quatro.slice(0, 3), ['Cometa', 'Died', '0:30'], ['Pinguim', 'Died', '0:30']];
    expect(painelUltimoVivo(montar([{ wl: 'L', eventos: empate }]))).toMatchObject({ comUmOuNenhum: 1, semSaber: 1 });
  });
});

describe('linhas e rounds', () => {
  it('o mesmo time e mapa duas vezes no dia: a linha vai para o round do vídeo certo', () => {
    const d = montar([
      { n: 1, wl: 'W', lado: 'Defense', url: `${V}100s`, eventos: [['Brisa', 'Kill', '2:00', '', 160]] },
      { n: 1, wl: 'W', lado: 'Defense', url: `${V}5000s`, eventos: [['Lume', 'Kill', '2:00', '', 5060]] },
    ]);
    // A leitura não consegue decidir (mesma chave, mesmo lado e resultado); o vídeo decide.
    expect(d.eventos.map((e) => e.round)).toEqual([null, null]);
    expect(eventosPorRound(d)).toEqual([[0], [1]]);
    expect(linhaDoTempo(d, 1).lances.map((l) => l.quem)).toEqual(['Lume']);
  });

  it('o link do começo do round não desempata', () => {
    const d = montar([{ wl: 'L', lado: 'Defense', eventos: [['Brisa', 'Kill', '2:00', '', 1030], ['Lume', 'Died', '2:00']] }]);
    expect(resumo(primeira(d))).toEqual(['Brisa kill ?v? ?', 'Lume morte ?v? ?']);
  });

  it('sem a coluna Opponent os dados saem como entraram', () => {
    const abas = { 'Dados das Taticas': [['Team Name']] as Tabela, 'Kill Timings': [['Date']] as Tabela };
    const d = lerPlanilha(abas);
    expect(anexarOponentes(d, abas)).toBe(d);
  });
});
