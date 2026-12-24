/** A primeira tela não faz conta nova: cada número tem que sair igual ao dos painéis (os mesmos da planilha). */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { lerPlanilha, painelHomepage, painelIndividualStats, tabelaDeMapas } from '../../../../shared/painel/src/index.ts';
import { ordenarLinhas, proximoSentido } from '../../componentes/ordem';
import { paraAsContas, SEM_FILTRO } from '../../nucleo/filtros';
import { mapasDeFora, soDoPool } from '../../nucleo/pool';
import { contasDoInicio, MINIMO_DE_ROUNDS_DO_MAPA, NA_TIRA, ranking, temAmostraDeJogadores, type MapaNaLista } from './contas';
import { scrimsDaLista } from './vods';

const tudo = lerPlanilha(inventar({ mapas: 60, semente: 11, estranhezas: true }).tabelas);
// o que a tela recebe por padrão: só os mapas do pool
const dados = soDoPool(tudo);
const soma = (lista: readonly number[]) => lista.reduce((a, b) => a + b, 0);

describe('os números da primeira tela', () => {
  const filtros = [
    ['sem filtro', paraAsContas(SEM_FILTRO)],
    ['só o tier 1', paraAsContas({ ...SEM_FILTRO, tiers: [true, false, false] })],
    ['um adversário', paraAsContas({ ...SEM_FILTRO, porAdversario: true, adversarios: [dados.mapas[0]!.adversario] })],
    ['dois adversários', paraAsContas({ ...SEM_FILTRO, porAdversario: true, adversarios: [...new Set(dados.mapas.map((m) => m.adversario))].slice(0, 2) })],
    ['um período', paraAsContas({ ...SEM_FILTRO, inicio: '2031-01-08', fim: '2031-01-16' })],
  ] as const;

  it.each(filtros)('%s: totais, ataque, defesa e primeiros duelos saem do painel da Homepage', (_nome, filtro) => {
    const c = contasDoInicio(dados, filtro);
    // o painel da planilha, com a planilha inteira: ele mesmo deixa o Consulate de fora
    const painel = painelHomepage(tudo, filtro);
    expect(c.totais.total).toBeGreaterThan(0);
    expect(c.totais).toMatchObject({ vitorias: painel.totais.wins, empates: painel.totais.draws, derrotas: painel.totais.losses, total: painel.totais.total });
    expect(c.totais.winrate).toBeCloseTo(painel.totais.wins / painel.totais.total, 12);
    expect(c.atk.valor).toBeCloseTo(painel.lados.atkWin, 12);
    expect(c.def.valor).toBeCloseTo(painel.lados.defWin, 12);
    expect(c.duelos.w).toBe(soma(painel.mapas.map((m) => m.duelos.geral.opk)));
    expect(c.duelos.n - c.duelos.w).toBe(soma(painel.mapas.map((m) => m.duelos.geral.opd)));
    // a linha de tendência do winrate soma os mesmos mapas do número grande
    expect(soma(c.winratePorSemana.map((s) => s.w))).toBe(c.totais.vitorias);
    expect(soma(c.winratePorSemana.map((s) => s.n))).toBe(c.totais.total);
    // somando as semanas, dá o total dos cartões (os mapas inventados têm todos data)
    expect(soma(c.semanas.map((s) => s.atk.w))).toBe(c.atk.w);
    expect(soma(c.semanas.map((s) => s.def.n))).toBe(c.def.n);
  });

  it('a tira vai do mais antigo ao mais novo e acaba no último jogado', () => {
    const c = contasDoInicio(dados, paraAsContas(SEM_FILTRO));
    expect(c.tira).toHaveLength(NA_TIRA);
    expect(c.tira.map((j) => j.dia!)).toEqual([...c.tira.map((j) => j.dia!)].sort((a, b) => a - b));
    expect(c.tira.at(-1)!.dia).toBe(Math.max(...tabelaDeMapas(dados, paraAsContas(SEM_FILTRO)).map((j) => j.dia ?? 0)));
    expect(c.periodo).not.toBeNull();
    expect(c.periodo!.inicio).toBeLessThanOrEqual(c.periodo!.fim);
  });

  it('o K/D de cada jogador é o da aba Individual Stats e a média é todas as kills por todas as mortes', () => {
    const c = contasDoInicio(dados, paraAsContas(SEM_FILTRO));
    const ind = painelIndividualStats(dados, paraAsContas(SEM_FILTRO)).total.geral;
    expect(c.jogadores.length).toBe(5);
    for (const j of c.jogadores) expect(j.kd).toBe(ind.jogadores[j.indice]!.kd);
    expect(c.kdDoTime).toBeCloseTo(soma(ind.jogadores.map((j) => j.kills)) / soma(ind.jogadores.map((j) => j.mortes)), 12);
    expect(c.jogadores.map((j) => j.kd)).toEqual([...c.jogadores.map((j) => j.kd)].sort((a, b) => b - a));
  });

  it('jogador só entra no ranking com o mínimo de rounds com kills', () => {
    expect(temAmostraDeJogadores(11)).toBe(false);
    expect(temAmostraDeJogadores(12)).toBe(true);
  });
});

const mapa = (nome: string, vitorias: number, derrotas: number, rounds: number): MapaNaLista => ({
  mapa: nome,
  vitorias,
  empates: 0,
  derrotas,
  winrate: vitorias + derrotas ? vitorias / (vitorias + derrotas) : 0,
  atk: { w: 0, n: rounds / 2, valor: 0.5 },
  def: { w: 0, n: rounds / 2, valor: 0.5 },
  rounds,
});

describe('o que entra em ranking', () => {
  it('mapa com poucos rounds vai para o fim, mesmo com 100%', () => {
    const r = ranking([mapa('Novo', 1, 0, MINIMO_DE_ROUNDS_DO_MAPA - 1), mapa('Velho', 1, 3, 48)], 'geral');
    expect(r.map((x) => [x.mapa.mapa, x.poucos])).toEqual([
      ['Velho', false],
      ['Novo', true],
    ]);
  });

  it('no ataque conta o mínimo de rounds de ataque, e mapa sem round do lado fica fora', () => {
    const r = ranking([mapa('Curto', 2, 0, 20), mapa('Zero', 0, 0, 0)], 'atk');
    expect(r.map((x) => [x.mapa.mapa, x.poucos])).toEqual([['Curto', true]]);
  });
});

describe('com os mapas de fora do pool ligados', () => {
  const filtro = paraAsContas(SEM_FILTRO);
  it('o mapa entra nas tabelas e em todos os totais', () => {
    const [sem, com] = [contasDoInicio(dados, filtro), contasDoInicio(tudo, filtro)];
    const [mapa = ''] = mapasDeFora(tudo);
    const dele = painelHomepage(tudo, { ...filtro, mapas: [mapa] }).mapas[0]!;
    expect(dele.scrims).toBeGreaterThan(0);
    expect(sem.painel.mapas.map((m) => m.mapa)).not.toContain(mapa);
    expect(com.painel.mapas.map((m) => m.mapa)).toContain(mapa);
    expect(com.totais.total).toBe(sem.totais.total + dele.scrims);
    expect(com.totais.vitorias).toBe(sem.totais.vitorias + dele.wins);
    expect(com.atk.w).toBe(sem.atk.w + dele.atk.w);
    expect(com.duelos.w).toBe(sem.duelos.w + dele.duelos.geral.opk);
    expect(soma(com.winratePorSemana.map((s) => s.n))).toBe(com.totais.total);
    expect(soma(com.semanas.map((s) => s.def.n))).toBe(com.def.n);
  });
});

describe('o que o pé diz que ficou de fora', () => {
  it.each([
    ['sem filtro', SEM_FILTRO],
    ['só o tier 2', { ...SEM_FILTRO, tiers: [false, true, false] as const }],
    ['um período', { ...SEM_FILTRO, inicio: '2031-01-08', fim: '2031-01-16' }],
  ] as const)('%s: a busca de VODs = os números + os de fora', (_nome, f) => {
    const c = contasDoInicio(dados, paraAsContas(f));
    const fora = c.naoContados.semTier + c.naoContados.semPlacar + c.naoContados.semMapa;
    expect(scrimsDaLista(dados, f).length).toBe(c.totais.total + fora);
  });
});

describe('ordenar a tabela pelo título', () => {
  it('número começa do maior, texto de A a Z, e o segundo toque inverte', () => {
    expect(proximoSentido(null, 'w', false)).toBe('descending');
    expect(proximoSentido(null, 'mapa', true)).toBe('ascending');
    expect(proximoSentido({ id: 'w', sentido: 'descending' }, 'w', false)).toBe('ascending');
    expect(ordenarLinhas([2, 10, 1], (x) => x, 'descending')).toEqual([10, 2, 1]);
    expect(ordenarLinhas(['b', 'a'], (x) => x, 'ascending')).toEqual(['a', 'b']);
  });
});
