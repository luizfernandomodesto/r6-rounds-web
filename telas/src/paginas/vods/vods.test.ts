/** A busca de VODs: o texto, o filtro e a ordem de cada coluna, como na planilha. */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { diaISO, lerPlanilha, type MapaJogado } from '../../../../shared/painel/src/index.ts';
import { lerFiltros, paraAsContas } from '../../nucleo/filtros';
import { corteDoEndereco, mapasDosDados, passaNoCorte, soDosMapas } from '../../nucleo/pool';
import { contasDosMapas } from '../mapas/contas';
import {
  bansDaColuna,
  buscarVods,
  casaComABusca,
  chaveDoPeriodo,
  chavesDe,
  COLUNAS,
  type ColunaDeVod,
  enderecoDosScrims,
  escreverEscolha,
  type EscolhaDeVods,
  grupoInteiro,
  lerEscolha,
  marcar,
  nomesDasChaves,
  opcoesDaColuna,
  ORDEM_PADRAO,
  periodoDaChave,
  periodoMarcado,
  placarDoMapa,
  scrimsDaLista,
  SEM_ESCOLHA,
  SEM_PERIODO,
  TODOS_OS_MAPAS,
  VAZIA,
} from './vods';

const dados = lerPlanilha(inventar({ mapas: 60, semente: 11, estranhezas: true }).tabelas);
const lista = scrimsDaLista(dados);
/** Sem nada marcado em Map, os mapas são os do pool competitivo. */
const doPool = lista.filter((j) => j.mapa !== 'Consulate');
const nomes = nomesDasChaves(dados.mapas);
const com = (parte: Partial<EscolhaDeVods>): EscolhaDeVods => ({ ...SEM_ESCOLHA, ...parte });
const saldo = (j: MapaJogado): number => {
  const p = placarDoMapa(j)!;
  return p.nos - p.eles;
};

describe('a lista da busca de VODs', () => {
  it('tem todos os scrims, até os sem tier, do mais novo para o mais antigo', () => {
    expect(lista).toHaveLength(dados.mapas.length);
    expect(lista.some((j) => j.tier === null)).toBe(true);
    expect(lista.map((j) => j.dia!)).toEqual([...lista.map((j) => j.dia!)].sort((a, b) => b - a));
  });
});

describe('os mapas de fora do pool competitivo', () => {
  const quais = (parte: Partial<EscolhaDeVods>) => buscarVods(lista, com(parte));
  const consulate = lista.filter((j) => j.mapa === 'Consulate');

  it('não aparecem sem nada marcado; marcados em Map ou em "All Maps", sim', () => {
    expect(consulate.length).toBeGreaterThan(0);
    expect(quais({})).toEqual(doPool);
    expect(quais({ filtros: { tier: ['2'] } }).some((j) => j.mapa === 'Consulate')).toBe(false);
    expect(quais({ filtros: { mapa: ['consulate'] } })).toEqual(consulate);
    expect(quais({ filtros: { mapa: ['bank', 'consulate'] } })).toEqual(lista.filter((j) => j.mapa === 'Bank' || j.mapa === 'Consulate'));
    expect(quais({ filtros: { mapa: [TODOS_OS_MAPAS] } })).toEqual(lista);
  });

  it('a coluna Map oferece todos os mapas, com quantos scrims cada um tem', () => {
    for (const mapa of [[], [TODOS_OS_MAPAS], ['bank']]) {
      const opcoes = opcoesDaColuna(lista, com({ filtros: { mapa } }), 'mapa', nomes);
      expect(opcoes.find((o) => o.chave === 'consulate')).toEqual({ chave: 'consulate', nome: 'Consulate', n: consulate.length, filhos: [] });
      expect(opcoes.some((o) => o.chave === TODOS_OS_MAPAS)).toBe(false);
    }
    // nas outras colunas, os números são os da lista à vista
    const tiers = opcoesDaColuna(lista, SEM_ESCOLHA, 'tier', nomes);
    expect(tiers.reduce((s, o) => s + o.n, 0)).toBe(doPool.length);
  });

  it('escrever o nome do mapa acha os scrims dele, a partir de três letras', () => {
    for (const texto of ['Consulate', 'consulate', 'cons']) expect(quais({ texto }).filter((j) => j.mapa === 'Consulate'), texto).toEqual(consulate);
    const um = consulate.find((j) => j.adversario && j.dia !== null)!;
    expect(quais({ texto: `${um.adversario} consulate` })).toContain(um);
    expect(quais({ texto: um.adversario }).some((j) => j.mapa === 'Consulate')).toBe(false);
    expect(quais({ texto: 'co' }).some((j) => j.mapa === 'Consulate')).toBe(false);
    // com outro mapa marcado, vale a coluna
    expect(quais({ texto: 'consulate', filtros: { mapa: ['bank'] } })).toEqual([]);
  });

  it('marcar uma caixinha tira o "All Maps"', () => {
    expect(marcar([TODOS_OS_MAPAS], 'consulate')).toEqual(['consulate']);
  });
});

describe('o período da coluna Date', () => {
  const isos = [...new Set(doPool.flatMap((j) => (j.dia === null ? [] : [diaISO(j.dia)])))].sort();
  const noFiltro = (chave: string, hoje?: Date) => buscarVods(lista, com({ filtros: { data: [chave] } }), hoje);
  const dias = (l: MapaJogado[]) => [...new Set(l.map((j) => diaISO(j.dia)))].sort();

  it('datas escolhidas à mão, com as duas pontas dentro ou com uma só', () => {
    const [de, fim] = [isos[2]!, isos[5]!];
    expect(dias(noFiltro(`${de}..${fim}`))).toEqual(isos.filter((d) => d >= de && d <= fim));
    expect(dias(noFiltro(`${de}..`))).toEqual(isos.filter((d) => d >= de));
    expect(dias(noFiltro(`..${fim}`))).toEqual(isos.filter((d) => d <= fim));
    expect(noFiltro(`${fim}..${de}`)).toEqual([]);
    // sem data não está em período nenhum
    const semDia = { ...lista[0]!, linha: 9999, dia: null };
    expect(buscarVods([semDia], com({ filtros: { data: [`..${fim}`] } }))).toEqual([]);
  });

  it('os últimos 7 e 30 dias contam hoje', () => {
    const ultimo = isos.at(-1)!;
    const [ano, mes, dia] = ultimo.split('-').map(Number) as [number, number, number];
    const hoje = new Date(ano, mes - 1, dia, 15);
    for (const n of [7, 30]) {
      const primeiro = diaISO(lista.find((j) => j.dia !== null && diaISO(j.dia) === ultimo)!.dia! - (n - 1));
      expect(dias(noFiltro(`${n}d`, hoje))).toEqual(isos.filter((d) => d >= primeiro));
    }
    expect(noFiltro('7d', hoje).length).toBeLessThan(noFiltro('30d', hoje).length);
    expect(noFiltro('30d', new Date(ano + 1, 0, 1))).toEqual([]);
  });

  it('a lista de meses continua inteira com um período ligado, e o período não vira caixinha', () => {
    for (const chave of ['30d', `${isos[2]}..${isos[5]}`]) {
      expect(opcoesDaColuna(lista, com({ filtros: { data: [chave] } }), 'data', nomes)).toEqual(opcoesDaColuna(lista, SEM_ESCOLHA, 'data', nomes));
    }
    // nas outras colunas ele conta
    const chave = `${isos[2]}..${isos[5]}`;
    expect(opcoesDaColuna(lista, com({ filtros: { data: [chave] } }), 'tier', nomes).reduce((s, o) => s + o.n, 0)).toBe(noFiltro(chave).length);
  });

  it('ou o período, ou os meses e dias: marcar um tira o outro', () => {
    expect(marcar(['30d'], '2031-01')).toEqual(['2031-01']);
    expect(marcar(['2031-01-05..2031-02-01'], '2031-01-06')).toEqual(['2031-01-06']);
    expect(lerEscolha('?vdia=2031-01,30d').filtros.data).toEqual(['30d']);
  });

  it('vai e volta da chave, e data que não existe não conta', () => {
    for (const p of [{ ...SEM_PERIODO, periodo: '7' as const }, { ...SEM_PERIODO, periodo: '30' as const }, { ...SEM_PERIODO, inicio: '2031-01-05' }, { ...SEM_PERIODO, fim: '2031-02-01' }, { ...SEM_PERIODO, inicio: '2031-01-05', fim: '2031-02-01' }]) {
      expect(periodoDaChave(chaveDoPeriodo(p))).toEqual(p);
      expect(lerEscolha(escreverEscolha(com({ filtros: { data: [chaveDoPeriodo(p)] } })))).toEqual(com({ filtros: { data: [chaveDoPeriodo(p)] } }));
    }
    expect(chaveDoPeriodo(SEM_PERIODO)).toBe('');
    for (const chave of ['', '2031-01', '2031-01-05', '15d', '..', '2031-02-30..', VAZIA]) expect(periodoDaChave(chave), chave).toBeNull();
    expect(periodoMarcado(['2031-01'])).toBeNull();
    expect(periodoMarcado(undefined)).toBeNull();
    expect(lerEscolha('?vdia=2031-02-30..').filtros).toEqual({});
    expect(lerEscolha('?vdia=2031-02-30..2031-03-01').filtros.data).toEqual(['..2031-03-01']);
  });
});

describe('o texto da busca', () => {
  const jogo = { ...lista.find((j) => j.mapa === 'Club' && j.dia !== null)!, adversario: 'Leões do Norte' };
  const [ano, mes, d] = diaISO(jogo.dia).split('-') as [string, string, string];

  it('acha pelo adversário, pelo mapa, pelo outro nome do mapa e pela data, sem olhar acento nem maiúscula', () => {
    for (const texto of ['', '  ', 'leoes', 'LEÕES norte', 'club', 'clubhouse', 'vs leoes', `${mes}/${d}`, `${mes}/${d}/${ano.slice(2)}`, `${Number(mes)}/${Number(d)}/${ano}`, `${ano}-${mes}`, `club leoes ${mes}/${d}`]) {
      expect(casaComABusca(jogo, texto), texto).toBe(true);
    }
  });

  it('todas as palavras têm que casar', () => {
    for (const texto of ['leoes bank', 'zzz', `${mes}/${d} zzz`, `/${d}/`]) expect(casaComABusca(jogo, texto), texto).toBe(false);
    expect(casaComABusca({ ...jogo, dia: null }, `${mes}/${d}`)).toBe(false);
  });
});

describe('o filtro de cada coluna', () => {
  it('sem escolha são todos os do pool, e um mapa corta a lista na mesma ordem', () => {
    expect(buscarVods(lista, SEM_ESCOLHA)).toEqual(doPool);
    const bank = buscarVods(lista, com({ filtros: { mapa: ['bank'] } }));
    expect(bank.length).toBeGreaterThan(0);
    expect(bank).toEqual(lista.filter((j) => j.mapa === 'Bank'));
    expect(buscarVods(lista, com({ filtros: { mapa: ['bank', 'club'] } }))).toEqual(lista.filter((j) => j.mapa === 'Bank' || j.mapa === 'Club'));
    // coluna sem nada marcado = todas
    expect(buscarVods(lista, com({ filtros: { mapa: [], data: [] } }))).toEqual(doPool);
  });

  it('cada opção diz quantos scrims mostra, em todas as colunas e com outro filtro ligado', () => {
    for (const filtros of [{}, { mapa: ['bank', 'club'] }, { res: ['W'] }]) {
      for (const coluna of COLUNAS) {
        const escolha = com({ filtros });
        for (const o of opcoesDaColuna(lista, escolha, coluna, nomes).flatMap((x) => [x, ...x.filhos])) {
          const mostra = buscarVods(lista, com({ filtros: { ...filtros, [coluna]: [o.chave] } }));
          expect(mostra.length, `${coluna} ${o.chave}`).toBe(o.n);
          expect(o.n).toBeGreaterThan(0);
        }
      }
    }
  });

  it('as opções de uma coluna cobrem a lista inteira (menos nos bans, em que um scrim tem vários)', () => {
    for (const coluna of ['data', 'adv', 'mapa', 'tier', 'atk', 'def', 'res'] as const) {
      const opcoes = opcoesDaColuna(lista, SEM_ESCOLHA, coluna, nomes);
      expect(opcoes.reduce((s, o) => s + o.n, 0), coluna).toBe((coluna === 'mapa' ? lista : doPool).length);
      for (const o of opcoes) if (o.filhos.length) expect(o.filhos.reduce((s, f) => s + f.n, 0)).toBe(o.n);
    }
  });

  it('a data vem por mês, do mais novo para o mais antigo; o resultado, vitória, empate e derrota, com os placares dentro', () => {
    const meses = opcoesDaColuna(lista, SEM_ESCOLHA, 'data', nomes);
    expect(meses.map((m) => m.chave)).toEqual([...meses.map((m) => m.chave)].sort().reverse());
    for (const m of meses) for (const d of m.filhos) expect(d.chave.startsWith(m.chave)).toBe(true);
    const res = opcoesDaColuna(lista, SEM_ESCOLHA, 'res', nomes);
    expect(res.map((r) => r.chave)).toEqual(['W', 'T', 'L'].filter((r) => doPool.some((j) => j.resultado === r)));
    for (const r of res) for (const p of r.filhos) expect(p.chave.startsWith(`${r.chave} `)).toBe(true);
  });

  it('ban: o scrim aparece se o operador foi banido naquele bloco, só nele', () => {
    const jogo = doPool.find((j) => j.bansAtk.nossos.some(Boolean))!;
    const operador = bansDaColuna(jogo, 'atkNossos')[0]!;
    const achados = buscarVods(lista, com({ filtros: { atkNossos: [operador.toUpperCase()] } }));
    expect(achados).toContain(jogo);
    expect(achados).toEqual(doPool.filter((j) => j.bansAtk.nossos.some((b) => b.toUpperCase() === operador.toUpperCase())));
  });

  it('no filtro de bans, "?" (ninguém viu) e "-" (não teve) ficam depois dos operadores', () => {
    const estranho: MapaJogado = { ...lista[0]!, linha: 9998, bansAtk: { nossos: ['?', '-', 'mir'], deles: [] } };
    expect(opcoesDaColuna([estranho], SEM_ESCOLHA, 'atkNossos', nomes).map((o) => o.chave)).toEqual(['MIR', '?', VAZIA]);
  });

  it('linha sem data, sem tier, sem placar e sem bans cai na opção vazia, sempre a última', () => {
    const vazio: MapaJogado = { ...lista[0]!, linha: 9999, dia: null, adversario: '', tier: null, mapa: '', atk: null, def: null, resultado: null, bansAtk: { nossos: ['', '', ''], deles: [] }, bansDef: { nossos: [], deles: [] } };
    for (const coluna of COLUNAS) {
      expect(chavesDe(coluna, vazio), coluna).toEqual([VAZIA]);
      expect(opcoesDaColuna([vazio, ...lista], SEM_ESCOLHA, coluna, nomes).at(-1)!.chave).toBe(VAZIA);
      for (const sentido of ['ascending', 'descending'] as const) expect(buscarVods([vazio, ...lista], com({ ordem: { coluna, sentido } })).slice(-3), coluna).toContain(vazio);
    }
  });

  it('o que está marcado continua na lista mesmo sem nenhum scrim, com o nome da planilha', () => {
    const escolha = com({ texto: 'zzzz', filtros: { mapa: ['bank'], data: ['2030-12-25'], res: ['W 6-1'] } });
    expect(opcoesDaColuna(lista, escolha, 'mapa', nomes)).toEqual([{ chave: 'bank', nome: 'Bank', n: 0, filhos: [] }]);
    expect(opcoesDaColuna(lista, escolha, 'data', nomes)).toMatchObject([{ chave: '2030-12', n: 0, filhos: [{ chave: '2030-12-25', n: 0 }] }]);
    expect(opcoesDaColuna(lista, escolha, 'res', nomes)).toMatchObject([{ chave: 'W', n: 0, filhos: [{ chave: 'W 6-1', n: 0 }] }]);
  });
});

describe('marcar e desmarcar', () => {
  const [mes] = opcoesDaColuna(lista, SEM_ESCOLHA, 'data', nomes).filter((m) => m.filhos.length > 2);
  const dias = mes!.filhos;
  const grupo = grupoInteiro(doPool, 'data', mes!.chave);
  it('uma opção liga e desliga', () => {
    const [a, b] = opcoesDaColuna(lista, SEM_ESCOLHA, 'mapa', nomes);
    expect(marcar([], a!.chave)).toEqual([a!.chave]);
    expect(marcar([a!.chave], b!.chave)).toEqual([a!.chave, b!.chave]);
    expect(marcar([a!.chave, b!.chave], a!.chave)).toEqual([b!.chave]);
    expect(marcar([a!.chave], a!.chave)).toEqual([]);
  });
  it('o mês engole os dias dele, e tirar um dia do mês deixa os outros', () => {
    expect([...grupo.filhos].sort()).toEqual(dias.map((d) => d.chave).sort());
    expect(marcar([dias[0]!.chave, '2030-01-01'], mes!.chave, grupo)).toEqual(['2030-01-01', mes!.chave]);
    expect(marcar([mes!.chave], mes!.chave, grupo)).toEqual([]);
    expect(marcar([mes!.chave], dias[0]!.chave, grupo).sort()).toEqual(dias.slice(1).map((d) => d.chave).sort());
    expect(marcar([dias[1]!.chave], dias[0]!.chave, grupo)).toEqual([dias[1]!.chave, dias[0]!.chave]);
  });
  it('com outro filtro ligado, o que não está à vista não muda', () => {
    const doBank = opcoesDaColuna(lista, com({ filtros: { mapa: ['bank'] } }), 'data', nomes);
    const m = doBank.find((x) => x.filhos.length > 1 && x.filhos.length < grupoInteiro(lista, 'data', x.chave).filhos.length)!;
    const inteiro = grupoInteiro(lista, 'data', m.chave);
    const quantos = (data: string[]) => buscarVods(lista, com({ filtros: { data } })).length;
    // marcar um a um todos os dias à vista não vira o mês inteiro
    const umAUm = m.filhos.reduce<string[]>((x, f) => marcar(x, f.chave, inteiro), []);
    expect(quantos(umAUm)).toBe(m.filhos.reduce((n, f) => n + doPool.filter((j) => diaISO(j.dia) === f.chave).length, 0));
    expect(quantos(umAUm)).toBeLessThan(quantos([m.chave]));
    // tirar um dia do mês guarda os dias que o filtro esconde
    const [um] = m.filhos;
    expect(quantos(marcar([m.chave], um!.chave, inteiro))).toBe(quantos([m.chave]) - doPool.filter((j) => diaISO(j.dia) === um!.chave).length);
  });
});

describe('a ordem', () => {
  const em = (coluna: ColunaDeVod, sentido: 'ascending' | 'descending') => buscarVods(lista, com({ ordem: { coluna, sentido } }));
  it('dia crescente e decrescente', () => {
    const dia = (l: MapaJogado[]) => l.map((j) => j.dia!);
    expect(dia(em('data', 'descending'))).toEqual(dia(doPool));
    expect(dia(em('data', 'ascending'))).toEqual([...dia(doPool)].sort((a, b) => a - b));
  });
  it('adversário e mapa de A a Z e de Z a A; no empate, o mais novo primeiro', () => {
    const l = em('adv', 'ascending');
    expect(l.map((j) => j.adversario)).toEqual([...l.map((j) => j.adversario)].sort((a, b) => a.localeCompare(b)));
    for (let i = 1; i < l.length; i++) if (l[i]!.adversario === l[i - 1]!.adversario) expect(l[i]!.dia!).toBeLessThanOrEqual(l[i - 1]!.dia!);
    const z = em('mapa', 'descending');
    expect(z[0]!.mapa.localeCompare(z.at(-1)!.mapa)).toBeGreaterThan(0);
    for (let i = 1; i < z.length; i++) if (z[i]!.mapa === z[i - 1]!.mapa) expect(z[i]!.dia!).toBeLessThanOrEqual(z[i - 1]!.dia!);
  });
  it('resultado: do melhor placar para o pior', () => {
    const comPlacar = em('res', 'descending').filter((j) => placarDoMapa(j));
    expect(comPlacar.map(saldo)).toEqual([...comPlacar.map(saldo)].sort((a, b) => b - a));
    const pior = em('res', 'ascending').filter((j) => placarDoMapa(j));
    expect(pior.map(saldo)).toEqual([...pior.map(saldo)].sort((a, b) => a - b));
  });
});

describe('a escolha no endereço', () => {
  it('o padrão não aparece, e o resto da busca fica', () => {
    expect(escreverEscolha(SEM_ESCOLHA)).toBe('');
    expect(escreverEscolha(SEM_ESCOLHA, '?tiers=1&q=x&vres=W')).toBe('?tiers=1');
    expect(lerEscolha('')).toEqual(SEM_ESCOLHA);
    expect(lerEscolha('?ord=nada.desc').ordem).toEqual(ORDEM_PADRAO);
  });
  it('vai e volta sem perder nada, mesmo com vírgula ou % no nome', () => {
    const escolha = com({
      texto: 'leoes',
      ordem: { coluna: 'res', sentido: 'ascending' },
      filtros: { data: ['2031-01', '2031-02-03'], adv: ['time azul, o 2%2c', 'capivaras'], mapa: ['bank', 'club'], tier: ['1', VAZIA], atkDeles: ['THA'], res: ['W', 'L 5-7'] },
    });
    expect(lerEscolha(escreverEscolha(escolha))).toEqual(escolha);
    expect(lerEscolha('?vmapa=Bank&mapa=Club').filtros).toEqual({ mapa: ['bank'] });
  });
});

describe('das vitórias, empates e derrotas de Maps para a lista', () => {
  const HOJE = new Date(2031, 2, 1);
  const RESULTADOS = [['W', 'vitorias'], ['T', 'empates'], ['L', 'derrotas']] as const;
  const todos = mapasDosDados(dados);
  const adversarios = [...new Set(lista.map((j) => j.adversario))].slice(0, 3);
  const nome = (a: string): string => `nome=${encodeURIComponent(a)}`;

  /** A lista que abre ao clicar num resultado, com o endereço dela. */
  const abre = (qual: typeof dados, busca: string, mapas: readonly string[], resultado: 'W' | 'T' | 'L') => {
    const url = new URL(enderecoDosScrims(qual, busca, mapas, resultado, HOJE), 'http://x');
    expect(url.pathname).toBe('/vods');
    return { busca: url.search, scrims: buscarVods(scrimsDaLista(qual), lerEscolha(url.search), HOJE) };
  };

  it('a lista tem o mesmo tanto de scrims que o número, com qualquer filtro', () => {
    const quem = ['', 'tiers=1', 'tiers=13', `adv=1&${nome(adversarios[0]!)}`, `adv=1&${adversarios.map(nome).join('&')}`];
    const quando = ['', 'p=30', 'p=7', 'de=2031-01-10', 'ate=2031-02-10', 'de=2031-01-10&ate=2031-02-10'];
    const quais: [string, string[]][] = [['', []], ['fora=1', []], [`mapa=${todos.slice(0, 2).join(',')}`, todos.slice(0, 2)], ...todos.map((m): [string, string[]] => [`mapa=${m}`, [m]])];
    let soma = 0;
    for (const [mapa, mapas] of quais) {
      const doEndereco = soDosMapas(dados, passaNoCorte(corteDoEndereco('/maps/all', `?${mapa}`, todos)));
      const vistos = mapas.length ? soDosMapas(doEndereco, (m) => mapas.includes(m)) : doEndereco;
      for (const p of quando) {
        for (const q of quem) {
          const busca = `?${[mapa, p, q].filter(Boolean).join('&')}`;
          const { resumo } = contasDosMapas(vistos, paraAsContas(lerFiltros(busca), HOJE), mapas.length === 1, HOJE);
          for (const [resultado, n] of RESULTADOS) {
            expect(abre(dados, busca, mapas, resultado).scrims, `${busca} ${resultado}`).toHaveLength(resumo[n]);
            soma += resumo[n];
          }
        }
      }
    }
    expect(soma).toBeGreaterThan(500);
  });

  it('só os scrims daquele resultado, daquele mapa e daqueles adversários', () => {
    const { scrims } = abre(dados, `?mapa=Bank,Kafe&adv=1&${adversarios.map(nome).join('&')}`, ['Bank', 'Kafe'], 'W');
    expect(scrims.length).toBeGreaterThan(0);
    for (const j of scrims) {
      expect(['Bank', 'Kafe']).toContain(j.mapa);
      expect(adversarios).toContain(j.adversario);
      expect(saldo(j)).toBeGreaterThan(0);
    }
  });

  it('o scrim ainda sem tier, que Maps não conta, não aparece na lista', () => {
    const vencido = doPool.find((j) => saldo(j) > 0 && j.tier !== null)!;
    const sem = { ...dados, mapas: dados.mapas.map((j) => (j === vencido ? { ...j, tier: null } : j)) };
    const { vitorias } = contasDosMapas(soDosMapas(sem, passaNoCorte(corteDoEndereco('/maps/all', '', todos))), {}, false, HOJE).resumo;
    const { busca, scrims } = abre(sem, '', [], 'W');
    expect(scrims).toHaveLength(vitorias);
    expect(lerEscolha(busca).filtros.tier).toEqual(['1', '2', '3']);
    // e, quando não precisa, o filtro de tier fica limpo
    const comTier = { ...dados, mapas: dados.mapas.map((j) => ({ ...j, tier: j.tier ?? 2 })) };
    expect(lerEscolha(abre(comTier, '', [], 'W').busca).filtros.tier).toBeUndefined();
  });

  it('os filtros da tela de onde a pessoa veio ficam guardados, menos o mapa', () => {
    const { busca } = abre(dados, '?mapa=Bank&p=30&tiers=1', ['Bank'], 'L');
    expect(Object.fromEntries(new URLSearchParams(busca))).toMatchObject({ p: '30', tiers: '1', vres: 'L', vmapa: 'bank', vtier: '1', vdia: '30d' });
    expect(new URLSearchParams(busca).has('mapa')).toBe(false);
  });
});

describe('o nome que o site mostra', () => {
  const time = lista[0]!.adversario;
  const exibido = 'Zzz Time Exibido';
  const trocados = nomesDasChaves(dados.mapas, (n) => (n === time ? exibido : n));
  const doTime = doPool.filter((j) => j.adversario === time);

  it('a busca acha pelo nome exibido e pelo da planilha', () => {
    for (const texto of [time, exibido, `vs ${exibido.toLowerCase()}`]) expect(buscarVods(lista, com({ texto }), undefined, trocados), texto).toEqual(doTime);
    expect(casaComABusca(doTime[0]!, exibido)).toBe(false);
  });

  it('a opção mostra o exibido, e a chave que vai para o endereço continua a da planilha', () => {
    expect(trocados.adv.get(time.toLowerCase())).toBe(exibido);
    expect(opcoesDaColuna(lista, SEM_ESCOLHA, 'adv', trocados).map((o) => o.chave)).toContain(time.toLowerCase());
    expect(buscarVods(lista, com({ filtros: { adv: [time.toLowerCase()] } }), undefined, trocados)).toEqual(doTime);
  });

  it('a ordem de A a Z segue o nome que aparece', () => {
    const emOrdem = buscarVods(lista, com({ ordem: { coluna: 'adv', sentido: 'ascending' } }), undefined, trocados);
    expect(emOrdem.slice(-doTime.length).every((j) => j.adversario === time)).toBe(true);
    expect(emOrdem[0]!.adversario).not.toBe(time);
  });
});
