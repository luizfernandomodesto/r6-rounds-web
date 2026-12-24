/** Marcar dois adversários tem que dar, em todas as abas, a soma do que cada um dá sozinho. */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../ferramentas/inventar';
import { lerPlanilha, painelBombStats, painelHomepage, painelIndividualStats, painelRoundTracker, painelStratsStats } from '../../../shared/painel/src/index.ts';
import { lerFiltros, paraAsContas } from '../nucleo/filtros';
import { mudancaDeAdversario, quantosFiltros } from './Filtros';

const dados = lerPlanilha(inventar({ mapas: 80, semente: 7 }).tabelas);
const [A, B] = [...new Set(dados.mapas.map((m) => m.adversario).filter(Boolean))] as [string, string];
const filtro = (...nomes: string[]) => paraAsContas({ ...lerFiltros(''), ...mudancaDeAdversario(nomes) });

/** Soma tudo o que é contagem (número inteiro) no painel. */
const soma = (lista: readonly number[]) => lista.reduce((x, y) => x + y, 0);
const CONTAS: [string, (f: ReturnType<typeof filtro>) => number[]][] = [
  ['Homepage', (f) => { const t = painelHomepage(dados, f).totais; return [t.wins, t.draws, t.losses, t.total]; }],
  ['Strats', (f) => { const p = painelStratsStats(dados, { ...f, mapa: 'Bank' }); return [soma(p.atk.map((l) => l.vezes)), soma(p.def.map((l) => l.vezes))]; }],
  ['Bombs', (f) => { const p = painelBombStats(dados, f); return [soma(p.mapas.flatMap((m) => m.atk.map((b) => b.w + b.l))), soma(p.mapas.flatMap((m) => m.def.map((b) => b.w + b.l)))]; }],
  ['Jogadores', (f) => painelIndividualStats(dados, f).total.geral.jogadores.flatMap((j) => [j.kills, j.mortes])],
  ['Rounds', (f) => [painelRoundTracker(dados, f).rounds.length]],
];

describe('vários adversários ao mesmo tempo', () => {
  it.each(CONTAS)('%s: os dois juntos são a soma de cada um', (_aba, contar) => {
    const [a, b, dois, todos] = [filtro(A), filtro(B), filtro(A, B), filtro()].map(contar) as [number[], number[], number[], number[]];
    expect(soma(a)).toBeGreaterThan(0);
    expect(soma(b)).toBeGreaterThan(0);
    expect(dois).toEqual(a.map((n, i) => n + b[i]!));
    expect(soma(dois)).toBeLessThan(soma(todos));
  });

  it('desmarcar todos volta para "todos", e vários contam como um filtro só', () => {
    expect(mudancaDeAdversario([])).toEqual({ porAdversario: false, adversarios: [] });
    expect(quantosFiltros({ ...lerFiltros(''), ...mudancaDeAdversario([A, B]) })).toBe(1);
  });
});
