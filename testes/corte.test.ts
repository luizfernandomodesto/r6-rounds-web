/** O que cada quadrado usa da planilha e o corte da remessa: nada do que está escondido fica nela, e nada do que está à vista falta. */
import { describe, expect, it } from 'vitest';
import { inventar } from '../ferramentas/inventar.ts';
import type { NomeDaTabela } from '../shared/contrato';
import { cortarRemessa, nomeDoCorte, partesDasColunas } from '../shared/corte';
import { lerPlanilha } from '../shared/painel/src/index.ts';
import { TITULOS_EVENTOS, TITULOS_MAPAS, TITULOS_ROUNDS } from '../shared/painel/src/leitura.ts';
import { comMudanca, DENTRO_DE, ehItem, estaAVista, type Item, type Parte, PARTES, partesAVista, type Quadrado, QUADRADOS, TELAS, telaDo } from '../shared/visao';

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

describe('o que está à vista', () => {
  it('com a tela escondida, os quadrados dela somem; com o quadrado de fora escondido, o de dentro também', () => {
    expect(estaAVista(new Set<Item>(['jogadores']), 'jogadores.todos')).toBe(false);
    expect(estaAVista(new Set<Item>(['jogadores']), 'mapas.jogadores')).toBe(true);
    for (const [dentro, fora] of Object.entries(DENTRO_DE) as [Quadrado, Quadrado][]) {
      expect(telaDo(dentro)).toBe(telaDo(fora));
      expect(estaAVista(new Set([fora]), dentro)).toBe(false);
      expect(estaAVista(new Set([dentro]), fora)).toBe(true);
    }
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

  it('só aceita o que existe', () => {
    expect([...TELAS.keys(), ...TODOS].every(ehItem)).toBe(true);
    for (const nada of ['', 'mapas.', 'mapas.nada', 'toString', '__proto__', 'pessoas']) expect(ehItem(nada)).toBe(false);
  });
});
