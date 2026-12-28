/** O que cada quadrado usa da planilha e o corte da remessa: nada do que está escondido fica nela, e nada do que está à vista falta. */
import { describe, expect, it } from 'vitest';
import { inventar } from '../ferramentas/inventar.ts';
import type { NomeDaTabela, Remessa } from '../shared/contrato';
import { cortarRemessa, nomeDoCorte, partesDasColunas } from '../shared/corte';
import { anexarOponentes, eventosPorRound } from '../shared/painel/src/analises/index.ts';
import { lerPlanilha, painelIndividualStats } from '../shared/painel/src/index.ts';
import { TITULOS_EVENTOS, TITULOS_MAPAS, TITULOS_ROUNDS } from '../shared/painel/src/leitura.ts';
import { comMudanca, DENTRO_DE, ehItem, estaAVista, type Item, type Parte, PARTES, partesAVista, type Quadrado, QUADRADOS, TELAS, telaDo, temDadosDeJogador } from '../shared/visao';

const TODOS = Object.keys(QUADRADOS) as Quadrado[];
const inteira = inventar({ mapas: 40 });
const tudo = new Set<Parte>(PARTES);
const so = (...q: Quadrado[]) => new Set<Item>(TODOS.filter((x) => !q.includes(x)));

describe('a coluna de cada dado', () => {
  it('todo título que a leitura aceita tem a sua parte (só o "HIGHLIGHT", que nenhum quadrado mostra, vai só com a aba inteira)', () => {
    const titulos: Record<NomeDaTabela, object> = { rounds: TITULOS_ROUNDS, mapas: TITULOS_MAPAS, eventos: TITULOS_EVENTOS };
    for (const nome of ['rounds', 'mapas', 'eventos'] as const) {
      const lista = Object.values(titulos[nome]).flat() as string[];
      const semParte = lista.filter((_, i) => partesDasColunas(nome, lista)[i] === null);
      expect(semParte, nome).toEqual(nome === 'rounds' ? ['highlight'] : []);
    }
  });

  it('as colunas de cada jogador e os bans, com os nomes nas duas línguas', () => {
    const titulos = ['Pipoca\nKills', 'Pipoca Died', 'Pipoca Morreu', 'Pipoca Objective', 'Pipoca Objetivo', 'Pipoca OP', 'Pipoca 1vX', 'Ban 1 100T', 'Ban 3 Inimigo'];
    expect(partesDasColunas('rounds', titulos)).toEqual([
      ...['rounds.kills', 'rounds.kills', 'rounds.kills', 'rounds.objetivos', 'rounds.objetivos', 'rounds.operadores', 'rounds.umContraX', 'rounds.bans', 'rounds.bans'],
    ]);
    // na Homepage, o título dos bans vale para as colunas sem título que vêm depois dele
    expect(partesDasColunas('mapas', ['DAY', '', '100T BANS', '', '', 'our points', '', 'VOD LINK'])).toEqual([
      'scrims', null, 'scrims.bans', 'scrims.bans', 'scrims.bans', null, null, 'scrims.video',
    ]);
  });

  it('coluna que o site não conhece só sai com a tabela inteira à vista', () => {
    const remessa = structuredClone(inteira);
    for (const t of Object.values(remessa.tabelas)) t.linhas.forEach((l, i) => l.push(i ? 'segredo' : 'Anotação nova'));
    const cortar = (partes: ReadonlySet<Parte>) => JSON.stringify(cortarRemessa(remessa, partes).tabelas);
    const semInteiras = new Set(PARTES.filter((p) => !p.endsWith('.tudo')));
    expect(cortar(semInteiras)).not.toContain('segredo');
    expect(cortarRemessa(remessa, new Set([...semInteiras, 'rounds.tudo'])).tabelas.rounds).toEqual(remessa.tabelas.rounds);
  });
});

describe('o corte', () => {
  it('as linhas e os títulos continuam no lugar; as células de fora ficam em branco', () => {
    const cortada = cortarRemessa(inteira, partesAVista(so('mapas.winrate', 'rounds.lista')));
    for (const nome of ['mapas', 'rounds'] as const) {
      const [antes, depois] = [inteira.tabelas[nome], cortada.tabelas[nome]];
      expect(depois.primeiraLinha).toBe(antes.primeiraLinha);
      expect(depois.linhas.map((l) => l.length)).toEqual(antes.linhas.map((l) => l.length));
      expect(depois.linhas[0]).toEqual(antes.linhas[0]);
    }
    // de uma tabela que ninguém usa, só os títulos
    expect(cortada.tabelas.eventos.linhas).toEqual([inteira.tabelas.eventos.linhas[0]]);
    const lida = lerPlanilha(cortada.tabelas).rounds;
    const certa = lerPlanilha(inteira.tabelas).rounds;
    expect(lida.map((r) => [r.linha, r.mapa, r.resultado, r.duelista, r.url])).toEqual(certa.map((r) => [r.linha, r.mapa, r.resultado, r.duelista, r.url]));
    expect(lida.flatMap((r) => [...r.kills, ...r.mortes, ...r.operadores]).filter(Boolean)).toEqual([]);
    expect(certa.flatMap((r) => r.kills).filter(Boolean)).not.toEqual([]);
  });

  it('com tudo à vista, ou com uma aba que não existe na planilha, nada muda', () => {
    expect(nomeDoCorte(partesAVista(new Set()))).toBe('');
    expect(lerPlanilha(cortarRemessa(inteira, tudo).tabelas)).toEqual(lerPlanilha(inteira.tabelas));
    const vazia = structuredClone(inteira);
    vazia.tabelas.eventos.linhas = [];
    expect(cortarRemessa(vazia, new Set(['rounds'])).tabelas.eventos.linhas).toEqual([]);
  });

  it('cortes diferentes têm nomes diferentes', () => {
    const nomes = PARTES.map((p) => nomeDoCorte(new Set(PARTES.filter((x) => x !== p))));
    expect(new Set(nomes).size).toBe(PARTES.length);
  });
});

describe('o que vai trocado, porque serve para a conta e não aparece', () => {
  /** A planilha inventada com links do YouTube e o primeiro mapa jogado duas vezes no mesmo dia, contra o mesmo time. */
  function comVideos(): Remessa {
    const remessa = structuredClone(inteira);
    const { rounds, eventos } = remessa.tabelas;
    const coluna = (linhas: string[][], titulo: string) => linhas[0]!.indexOf(titulo);
    const doYoutube = (link: string) => link.replace(/^https:\/\/video\.exemplo\/(\d+)\?t=(\d+)$/, 'https://www.youtube.com/watch?v=segredo_$1&t=$2s');
    const deOnde = ['Date', 'Team Name', 'Map'].map((x) => coluna(rounds.linhas, x));
    const [primeira, segunda] = [rounds.linhas[1]!, rounds.linhas[13]!];
    const igualar = (linhas: string[][], onde: number[]) => {
      const era = deOnde.map((i) => segunda[i]);
      for (const l of linhas) if (onde.every((i, k) => l[i] === era[k])) onde.forEach((i, k) => (l[i] = primeira[deOnde[k]!]!));
    };
    igualar(eventos.linhas, ['Date', 'Team', 'Map'].map((x) => coluna(eventos.linhas, x)));
    igualar(rounds.linhas.filter((l) => l !== segunda), deOnde);
    for (const i of deOnde) segunda[i] = primeira[i]!;
    for (const [tabela, titulo] of [[rounds, 'Round URL'], [eventos, 'Link']] as const) {
      const i = coluna(tabela.linhas, titulo);
      for (const l of tabela.linhas.slice(1)) l[i] = doYoutube(l[i]!);
    }
    return remessa;
  }
  const comQuadrado = (parte: Parte) => TODOS.filter((q) => (QUADRADOS[q] as readonly Parte[]).includes(parte));

  it('sem nenhum quadrado de vídeo à vista, nenhum vídeo sai, e cada kill continua no round dela', () => {
    const remessa = comVideos();
    const cortada = cortarRemessa(remessa, partesAVista(new Set<Item>([...comQuadrado('rounds.video'), ...comQuadrado('scrims.video')])));
    expect(JSON.stringify(remessa.tabelas)).toContain('segredo_');
    expect(JSON.stringify(cortada.tabelas)).not.toContain('segredo_');
    const [certa, lida] = [lerPlanilha(remessa.tabelas), lerPlanilha(cortada.tabelas)];
    // o caso só vale se o link fizer falta: sem ele, sobram kills sem round
    const semLink = structuredClone(remessa);
    for (const l of semLink.tabelas.eventos.linhas.slice(1)) l[semLink.tabelas.eventos.linhas[0]!.indexOf('Link')] = '';
    expect(eventosPorRound(lerPlanilha(semLink.tabelas))).not.toEqual(eventosPorRound(certa));
    expect(eventosPorRound(lida)).toEqual(eventosPorRound(certa));
  });

  it('com um quadrado que mostra vídeo, os links vão como são nas duas abas', () => {
    const remessa = comVideos();
    const { rounds, eventos } = cortarRemessa(remessa, partesAVista(so('rounds.lista', 'jogadores.relogio'))).tabelas;
    for (const [tabela, titulo, de] of [[rounds, 'Round URL', remessa.tabelas.rounds], [eventos, 'Link', remessa.tabelas.eventos]] as const) {
      const i = tabela.linhas[0]!.indexOf(titulo);
      expect(tabela.linhas.map((l) => l[i])).toEqual(de.linhas.map((l) => l[i]));
    }
    // a tabela inteira mostra os links: quem a vê tem que receber os de verdade nas duas
    for (const q of [...comQuadrado('rounds.tudo'), ...comQuadrado('eventos.tudo')]) expect(QUADRADOS[q]).toContain('rounds.video');
  });

  it('sem nenhum quadrado com dados de jogador, ninguém sabe de quem é o primeiro duelo, e a soma do time não muda', () => {
    const remessa = structuredClone(inteira);
    const { linhas } = remessa.tabelas.rounds;
    const nome = linhas[0]!.indexOf('Player');
    linhas[1]![nome] = 'Not in the VOD';
    linhas[2]![nome] = 'Apelido Estranho';
    const cortada = cortarRemessa(remessa, partesAVista(new Set<Item>(TODOS.filter(temDadosDeJogador))));
    expect(cortada.tabelas.rounds.linhas[1]![nome]).toBe('Not in the VOD');
    const nomes = new Set(cortada.tabelas.rounds.linhas.slice(2).map((l) => l[nome]));
    expect([...nomes].sort()).toEqual(['', '?', lerPlanilha(inteira.tabelas).jogadores[0]!.nome]);
    const duelos = (r: Remessa) => lerPlanilha(r.tabelas).rounds.map((x) => [x.duelo, x.duelista !== null]);
    expect(duelos(cortada)).toEqual(duelos(remessa));
    expect(temDadosDeJogador('strats.lista')).toBe(false);
    // os goals não vêm da planilha, mas os de um jogador dizem de quem são
    expect(TELAS.get('goals')!.filter(temDadosDeJogador)).toEqual(['goals.jogadores']);
    expect(TELAS.get('inicio')!.filter(temDadosDeJogador)).toEqual(['inicio.goals']);
  });

  it('sem a setinha das strats, o que só ela mostra não sai do servidor', () => {
    const so = (...escondidos: Item[]) => partesAVista(new Set<Item>([...TELAS.keys()].filter((t) => t !== 'strats').concat(escondidos as never[])));
    expect(so().has('rounds.kills')).toBe(true);
    const semSetinha = so('strats.abrir');
    for (const p of ['rounds.kills', 'rounds.duelista', 'rounds.objetivos', 'rounds.umContraX', 'rounds.video'] as const) expect(semSetinha.has(p), p).toBe(false);
    for (const p of ['rounds.strat', 'rounds.duelo', 'rounds.temDuelista'] as const) expect(semSetinha.has(p), p).toBe(true);
  });

  it('o ranking dos mapas sem o OPK não leva os primeiros duelos; com ele, só de que lado foi cada um', () => {
    const tem = (...q: Quadrado[]) => ['rounds.duelo', 'rounds.temDuelista', 'rounds.duelista', 'rounds.kills'].filter((p) => partesAVista(so(...q)).has(p as Parte));
    for (const tela of ['mapas', 'geral'] as const) {
      expect(tem(`${tela}.ranking`)).toEqual([]);
      expect(tem(`${tela}.ranking`, `${tela}.rankingOpk`)).toEqual(['rounds.duelo']);
      // dentro da lista: sem ela, os números dele também não saem
      expect(tem(`${tela}.rankingOpk`)).toEqual([]);
    }
  });

  it('as strats e os mapas a trabalhar da Home só levam os rounds, sem jogador nenhum; e os mapas, nem o nome das strats', () => {
    // cada um só aparece com a aba de onde sai à vista; os mapas, também com o winrate de cada lado
    const aMais = (q: Quadrado, ...comEle: Quadrado[]) => [...partesAVista(so(q, ...comEle))].filter((p) => !partesAVista(so(...comEle)).has(p));
    expect(partesAVista(so('strats.lista')).has('rounds.strat')).toBe(true);
    expect(aMais('inicio.strats', 'strats.lista')).toEqual([]);
    expect(aMais('inicio.fracos', 'inicio.lados', 'mapas.bans')).toEqual(['rounds']);
  });

  it('quem só vê um quadrado com o Rating recebe tudo o que a conta usa: o número é o mesmo para todos', () => {
    const numeros = (tabelas: Remessa['tabelas']) => painelIndividualStats(anexarOponentes(lerPlanilha(tabelas), tabelas)).total;
    const certo = numeros(inteira.tabelas);
    expect(certo.geral.jogadores.reduce((s, j) => s + j.trocas, 0)).toBeGreaterThan(20);
    const doRating = ['mapas.bombsJogadores', 'geral.bombsJogadores', 'mapas.operadores', 'geral.operadores', 'strats.jogadores'] as const;
    const doJogador = ['resumo', 'comparado', 'tempo', 'operadores', 'porMapa', 'ganhos', 'todos'].map((x) => `jogadores.${x}` as Quadrado);
    for (const q of [...doRating, ...doJogador]) expect(numeros(cortarRemessa(inteira, new Set(QUADRADOS[q])).tabelas), q).toEqual(certo);
  });

  it('o nome do adversário da kill só vai para quem o vê; para quem só usa o Rating, vai um apelido', () => {
    const remessa = structuredClone(inteira);
    const onde = remessa.tabelas.eventos.linhas[0]!.indexOf('Opponent');
    for (const l of remessa.tabelas.eventos.linhas.slice(1)) l[onde] = 'Rival';
    const sai = (...q: Quadrado[]) => JSON.stringify(cortarRemessa(remessa, partesAVista(so(...q)))).includes('Rival');
    expect(sai('jogadores.relogio', 'jogadores.aberturas', 'jogadores.situacao', 'jogadores.ultimoVivo', 'duelos.numeros')).toBe(false);
    for (const q of comQuadrado('eventos.mesmoOponente')) expect(sai(q), q).toBe(false);
    // o "?" e o "TK" não são nomes, e a conta das mortes trocadas precisa deles
    const [um, outro, naoLido, tk] = remessa.tabelas.eventos.linhas.slice(1, 5);
    [um![onde], outro![onde], naoLido![onde], tk![onde]] = ['Rival', 'rival', '?', 'TK'];
    const { linhas } = cortarRemessa(remessa, partesAVista(so('jogadores.todos'))).tabelas.eventos;
    expect(linhas.slice(1, 5).map((l) => l[onde])).toEqual(['adversario_1', 'adversario_1', '?', 'TK']);
    for (const q of ['jogadores.mapaDeDuelos', 'duelos.lista', 'round.linhaDoTempo', 'tabela.eventos'] as const) expect(sai(q), q).toBe(true);
  });
});

describe('o que está à vista', () => {
  it('com a tela escondida, os quadrados dela somem; com o quadrado de fora escondido, o de dentro também', () => {
    expect(estaAVista(new Set<Item>(['jogadores']), 'jogadores.todos')).toBe(false);
    expect(estaAVista(new Set<Item>(['jogadores']), 'mapas.bombsJogadores')).toBe(true);
    // o quadro dos goals na Home some com a aba, e a Home que só tinha ele também
    expect(estaAVista(new Set<Item>(['goals']), 'inicio.goals')).toBe(false);
    expect(estaAVista(new Set<Item>(['goals', ...TELAS.get('inicio')!.filter((q) => q !== 'inicio.goals')]), 'inicio')).toBe(false);
    // as strats e os mapas a trabalhar somem com a aba de onde saem
    expect(estaAVista(new Set<Item>(['strats']), 'inicio.strats')).toBe(false);
    expect(estaAVista(new Set<Item>(['mapas']), 'inicio.fracos')).toBe(false);
    expect(estaAVista(new Set<Item>(['strats', 'mapas']), 'inicio')).toBe(true);
    for (const [dentro, foras] of Object.entries(DENTRO_DE) as [Quadrado, readonly Quadrado[]][]) {
      expect(estaAVista(new Set(foras), dentro), dentro).toBe(false);
      for (const fora of foras) {
        expect(telaDo(dentro)).toBe(telaDo(fora));
        expect(estaAVista(new Set([dentro]), fora)).toBe(true);
        // dentro de mais de um: basta um deles à vista
        expect(estaAVista(new Set([fora]), dentro)).toBe(foras.length > 1);
      }
    }
    // a setinha das strats serve às melhores e piores e à lista; sem ela, nada do que há dentro
    expect(estaAVista(new Set<Item>(['strats.destaques', 'strats.lista']), 'strats.jogadores')).toBe(false);
    expect(estaAVista(new Set<Item>(['strats.lista']), 'strats.jogadores')).toBe(true);
    for (const q of ['strats.jogadores', 'strats.rounds', 'strats.irParaRounds'] as const) expect(estaAVista(new Set<Item>(['strats.abrir']), q)).toBe(false);
    // o botão para Rounds e a setinha de lá se escondem sozinhos, e não puxam nenhum dado a mais
    for (const q of ['strats.irParaRounds', 'rounds.setaDaStrat'] as const) expect(partesAVista(new Set<Item>([q]))).toEqual(partesAVista(new Set()));
    expect(estaAVista(new Set<Item>(['strats.destaques', 'strats.lista']), 'strats')).toBe(false);
    // uma tela com todos os quadrados escondidos também some
    expect(estaAVista(so('inicio.mapas'), 'mapas')).toBe(false);
    expect(estaAVista(so('inicio.mapas'), 'inicio')).toBe(true);
  });

  it('sem nada escondido, tudo aparece', () => {
    for (const nada of [new Set<Item>(), new Set([''])]) expect([...TELAS.keys(), ...TODOS].filter((i) => !estaAVista(nada, i))).toEqual([]);
  });

  it('esconder uma tela guarda a escolha dos quadrados; mostrar uma tela toda escondida mostra tudo nela', () => {
    let e: Set<Item> = comMudanca(new Set(), 'mapas.bans', true);
    e = comMudanca(comMudanca(e, 'mapas', true), 'mapas', false);
    expect([...e]).toEqual(['mapas.bans']);
    const todos = TELAS.get('duelos')!.reduce<Set<Item>>((s, q) => comMudanca(s, q, true), e);
    expect(estaAVista(todos, 'duelos')).toBe(false);
    expect([...comMudanca(todos, 'duelos', false)]).toEqual(['mapas.bans']);
  });

  it('sem nada à vista, nada da planilha vai', () => {
    const partes = partesAVista(new Set<Item>(TELAS.keys()));
    expect(partes.size).toBe(0);
    for (const t of Object.values(cortarRemessa(inteira, partes).tabelas)) expect(t.linhas).toHaveLength(1);
  });

  it('os goals e a agenda da Home não vêm da planilha: só com eles à vista, nem a lista de scrims vai', () => {
    const daHome = TELAS.get('inicio')!;
    const so = (...ficam: Quadrado[]) => partesAVista(new Set<Item>([...TELAS.keys()].filter((t) => t !== 'inicio').concat(daHome.filter((q) => !ficam.includes(q)) as never[])));
    expect(daHome.slice(-2)).toEqual(['inicio.goals', 'inicio.agenda']);
    expect([...so('inicio.goals', 'inicio.agenda')]).toEqual([]);
    expect([...so('inicio.agenda', 'inicio.mapas')]).toEqual(['scrims']);
    // e escondê-los não corta nada dos outros
    expect(partesAVista(new Set<Item>(['inicio.goals', 'inicio.agenda']))).toEqual(partesAVista(new Set()));
  });

  it('só aceita o que existe', () => {
    expect([...TELAS.keys(), ...TODOS].every(ehItem)).toBe(true);
    for (const nada of ['', 'mapas.', 'mapas.nada', 'toString', '__proto__', 'pessoas']) expect(ehItem(nada)).toBe(false);
  });
});
