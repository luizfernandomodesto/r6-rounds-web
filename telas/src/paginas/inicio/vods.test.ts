/** A busca de VODs: o texto, o filtro e a ordem de cada coluna, como na planilha. */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { diaISO, lerPlanilha, type MapaJogado, tabelaDeMapas } from '../../../../shared/painel/src/index.ts';
import { paraAsContas, SEM_FILTRO } from '../../nucleo/filtros';
import {
  bansDaColuna,
  buscarVods,
  casaComABusca,
  chavesDe,
  COLUNAS,
  type ColunaDeVod,
  escreverEscolha,
  type EscolhaDeVods,
  grupoInteiro,
  lerEscolha,
  marcar,
  nomesDasChaves,
  opcoesDaColuna,
  ORDEM_PADRAO,
  placarDoMapa,
  scrimsDaLista,
  SEM_ESCOLHA,
  VAZIA,
} from './vods';

const dados = lerPlanilha(inventar({ mapas: 60, semente: 11, estranhezas: true }).tabelas);
const lista = scrimsDaLista(dados, SEM_FILTRO);
const nomes = nomesDasChaves(dados.mapas);
const com = (parte: Partial<EscolhaDeVods>): EscolhaDeVods => ({ ...SEM_ESCOLHA, ...parte });
const saldo = (j: MapaJogado): number => {
  const p = placarDoMapa(j)!;
  return p.nos - p.eles;
};

describe('a lista da busca de VODs', () => {
  it('sem escolha de tier nem de adversário mostra também os mapas sem tier, do mais novo para o mais antigo', () => {
    expect(lista).toHaveLength(dados.mapas.length);
    expect(lista.some((j) => j.tier === null)).toBe(true);
    expect(lista.map((j) => j.dia!)).toEqual([...lista.map((j) => j.dia!)].sort((a, b) => b - a));
  });

  it('com filtro, é a mesma seleção da tabela de mapas da Homepage', () => {
    const f = { ...SEM_FILTRO, tiers: [false, true, false] as const };
    expect(scrimsDaLista(dados, f).length).toBe(tabelaDeMapas(dados, paraAsContas(f)).length);
    expect(scrimsDaLista(dados, f).length).toBeGreaterThan(0);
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
  it('sem escolha é a lista inteira, e um mapa corta a lista na mesma ordem', () => {
    expect(buscarVods(lista, SEM_ESCOLHA)).toEqual(lista);
    const bank = buscarVods(lista, com({ filtros: { mapa: ['bank'] } }));
    expect(bank.length).toBeGreaterThan(0);
    expect(bank).toEqual(lista.filter((j) => j.mapa === 'Bank'));
    expect(buscarVods(lista, com({ filtros: { mapa: ['bank', 'club'] } }))).toEqual(lista.filter((j) => j.mapa === 'Bank' || j.mapa === 'Club'));
    // coluna sem nada marcado = todas
    expect(buscarVods(lista, com({ filtros: { mapa: [] } }))).toEqual(lista);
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
      expect(opcoes.reduce((s, o) => s + o.n, 0), coluna).toBe(lista.length);
      for (const o of opcoes) if (o.filhos.length) expect(o.filhos.reduce((s, f) => s + f.n, 0)).toBe(o.n);
    }
  });

  it('a data vem por mês, do mais novo para o mais antigo; o resultado, vitória, empate e derrota, com os placares dentro', () => {
    const meses = opcoesDaColuna(lista, SEM_ESCOLHA, 'data', nomes);
    expect(meses.map((m) => m.chave)).toEqual([...meses.map((m) => m.chave)].sort().reverse());
    for (const m of meses) for (const d of m.filhos) expect(d.chave.startsWith(m.chave)).toBe(true);
    const res = opcoesDaColuna(lista, SEM_ESCOLHA, 'res', nomes);
    expect(res.map((r) => r.chave)).toEqual(['W', 'T', 'L'].filter((r) => lista.some((j) => j.resultado === r)));
    for (const r of res) for (const p of r.filhos) expect(p.chave.startsWith(`${r.chave} `)).toBe(true);
  });

  it('ban: o scrim aparece se o operador foi banido naquele bloco, só nele', () => {
    const jogo = lista.find((j) => j.bansAtk.nossos.some(Boolean))!;
    const operador = bansDaColuna(jogo, 'atkNossos')[0]!;
    const achados = buscarVods(lista, com({ filtros: { atkNossos: [operador.toUpperCase()] } }));
    expect(achados).toContain(jogo);
    expect(achados).toEqual(lista.filter((j) => j.bansAtk.nossos.some((b) => b.toUpperCase() === operador.toUpperCase())));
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
  const grupo = grupoInteiro(lista, 'data', mes!.chave);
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
    expect(quantos(umAUm)).toBe(m.filhos.reduce((n, f) => n + lista.filter((j) => diaISO(j.dia) === f.chave).length, 0));
    expect(quantos(umAUm)).toBeLessThan(quantos([m.chave]));
    // tirar um dia do mês guarda os dias que o filtro esconde
    const [um] = m.filhos;
    expect(quantos(marcar([m.chave], um!.chave, inteiro))).toBe(quantos([m.chave]) - lista.filter((j) => diaISO(j.dia) === um!.chave).length);
  });
});

describe('a ordem', () => {
  const em = (coluna: ColunaDeVod, sentido: 'ascending' | 'descending') => buscarVods(lista, com({ ordem: { coluna, sentido } }));
  it('dia crescente e decrescente', () => {
    const dia = (l: MapaJogado[]) => l.map((j) => j.dia!);
    expect(dia(em('data', 'descending'))).toEqual(dia(lista));
    expect(dia(em('data', 'ascending'))).toEqual([...dia(lista)].sort((a, b) => a - b));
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
