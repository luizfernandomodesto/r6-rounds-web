/** A aba Strats: cada linha tem que sair igual à contagem feita de novo, à mão, direto na tabela inventada. */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { anexarOponentes } from '../../../../shared/painel/src/analises/index.ts';
import { type FiltroBase, lerPlanilha, painelStratsStats } from '../../../../shared/painel/src/index.ts';
import { buscarStrats, contasDasStrats, diasDasStrats, doLado, extremosDasStrats, roundsDaStrat, type Strat } from './contas';

const remessa = inventar({ mapas: 90, semente: 23 });
const dados = anexarOponentes(lerPlanilha(remessa.tabelas), remessa.tabelas);
const [titulos, ...linhas] = remessa.tabelas.rounds.linhas;
const coluna = (nome: string) => {
  const i = titulos!.indexOf(nome);
  if (i < 0) throw new Error(`sem a coluna ${nome}`);
  return i;
};
const C = { mapa: coluna('Map'), bomb: coluna('Bomb'), strat: coluna('Strat'), lado: coluna('Side'), wl: coluna('W OR L'), tier: coluna('Tier') };

const FILTROS: [string, FiltroBase, (tier: string) => boolean][] = [
  ['sem filtro', {}, (tier) => tier !== ''],
  ['só tier 2', { tiers: { 1: false, 2: true, 3: false } }, (tier) => tier === '2'],
];

describe.each(FILTROS)('as strats: %s', (_nome, filtro, entra) => {
  const { strats, semNome } = contasDasStrats(dados, filtro);

  it('cada mapa, lado, bomb e strat tem as vezes, os W e os L contados à mão', () => {
    const mao = new Map<string, { vezes: number; w: number; l: number }>();
    for (const l of linhas) {
      const lado = l[C.lado]!.toLowerCase();
      if (!entra(l[C.tier]!) || !l[C.strat] || !(lado.startsWith('atk') || lado.startsWith('att') || lado.startsWith('def'))) continue;
      const chave = [l[C.mapa], lado.startsWith('def') ? 'def' : 'atk', l[C.bomb], l[C.strat]].join('|').toLowerCase();
      const g = mao.get(chave) ?? { vezes: 0, w: 0, l: 0 };
      g.vezes++;
      if (l[C.wl] === 'W') g.w++;
      if (l[C.wl] === 'L') g.l++;
      mao.set(chave, g);
    }
    expect(strats.length).toBeGreaterThan(20);
    expect(Object.fromEntries(strats.map((s) => [s.chave, { vezes: s.vezes, w: s.w, l: s.l }]))).toEqual(Object.fromEntries(mao));
    for (const s of strats) expect(s.winPct).toBeCloseTo(s.w / s.vezes);
  });

  it('os rounds de cada strat são os que ela conta, do mais novo ao mais antigo', () => {
    for (const s of strats) {
      const rounds = roundsDaStrat(dados, filtro, s).map((i) => dados.rounds[i]!);
      expect(rounds).toHaveLength(s.vezes);
      expect(rounds.filter((r) => r.resultado === 'W')).toHaveLength(s.w);
      expect(rounds.every((r) => r.strat.toLowerCase() === s.strat.toLowerCase() && r.mapa === s.mapa && r.lado === s.lado)).toBe(true);
      const dias = rounds.map((r) => r.dia ?? 0);
      expect(dias).toEqual([...dias].sort((a, b) => b - a));
    }
  });

  it('vêm da mais feita para a menos, e o lado e o bomb só tiram linhas', () => {
    expect(strats.map((s) => s.vezes)).toEqual(strats.map((s) => s.vezes).sort((a, b) => b - a));
    const ataque = contasDasStrats(dados, filtro, 'atk');
    const defesa = contasDasStrats(dados, filtro, 'def');
    expect(ataque.strats).toEqual(strats.filter((s) => s.lado === 'atk'));
    expect(defesa.strats).toEqual(strats.filter((s) => s.lado === 'def'));
    expect(ataque.semNome + defesa.semNome).toBe(semNome);
    // as trocas de cada round continuam as dele com um bomb só marcado
    expect(strats.flatMap((s) => s.jogadores).reduce((s, j) => s + j.trocas, 0)).toBeGreaterThan(20);
    const { bomb } = strats[0]!;
    expect(contasDasStrats(dados, filtro, '', bomb).strats).toEqual(strats.filter((s) => s.bomb === bomb));
    // mais de um bomb marcado, de mapas diferentes: as strats de todos eles, com os mesmos números, e os rounds sem strat somados
    const outro = strats.find((s) => s.bomb && s.mapa !== strats[0]!.mapa)!.bomb;
    const dosDois = contasDasStrats(dados, filtro, '', `${bomb},${outro}`);
    expect(dosDois.strats).toEqual(strats.filter((s) => s.bomb === bomb || s.bomb === outro));
    expect(dosDois.semNome).toBe(contasDasStrats(dados, filtro, '', bomb).semNome + contasDasStrats(dados, filtro, '', outro).semNome);
  });

  it('são as mesmas do cartão de Maps', () => {
    const { mapa } = strats[0]!;
    const p = painelStratsStats(dados, { ...filtro, mapa });
    expect(strats.filter((s) => s.mapa === mapa)).toHaveLength(p.atk.length + p.def.length);
  });
});

const uma = (strat: string, w: number, vezes: number): Strat => ({ ...contasDasStrats(dados, {}).strats[0]!, strat, chave: strat, w, l: vezes - w, vezes, winPct: w / vezes, winPctDecididos: w / vezes });

describe('as melhores e as piores', () => {
  const nomes = (x: readonly Strat[]) => x.map((s) => s.strat);
  const boas = (n: number, vezes: number) => Array.from({ length: n }, (_, i) => uma(`boa ${i} de ${vezes}`, vezes - i, vezes));
  const ruins = (n: number, vezes: number) => Array.from({ length: n }, (_, i) => uma(`ruim ${i} de ${vezes}`, i, vezes));

  it('acima de 50% são as melhores, da maior para a menor; abaixo são as piores, da menor para a maior; 50% não é nem uma nem outra', () => {
    const { melhores, piores } = extremosDasStrats([uma('meio', 5, 10), uma('boa', 8, 10), uma('ruim', 4, 10), uma('pior', 1, 10), uma('melhor', 9, 10)], 10);
    expect([nomes(melhores), nomes(piores)]).toEqual([['melhor', 'boa'], ['pior', 'ruim']]);
  });

  it('no empate vale a que tem mais rounds, dos dois lados', () => {
    const { melhores, piores } = extremosDasStrats([uma('boa curta', 5, 5), uma('boa longa', 12, 12), uma('ruim curta', 0, 5), uma('ruim longa', 0, 12)], 3);
    expect([nomes(melhores), nomes(piores)]).toEqual([['boa longa', 'boa curta'], ['ruim longa', 'ruim curta']]);
  });

  it('o mínimo é 10, e desce para 5 e para 3 quando faltam strats de um lado', () => {
    const muitas = [...boas(4, 12), ...ruins(3, 12)];
    expect(extremosDasStrats([...muitas, uma('sorte', 5, 5)])).toMatchObject({ minimo: 10, melhores: { length: 4 }, piores: { length: 3 } });
    expect(extremosDasStrats([...boas(4, 12), ...ruins(3, 6)])).toMatchObject({ minimo: 5, melhores: { length: 4 }, piores: { length: 3 } });
    expect(extremosDasStrats([...boas(4, 12), ...ruins(1, 6), ...ruins(2, 3)])).toMatchObject({ minimo: 3, piores: { length: 3 } });
    // descer não traz mais nenhuma para o lado que falta: fica no mais exigente
    expect(extremosDasStrats([...boas(4, 12), ...ruins(1, 12), ...boas(3, 4)])).toMatchObject({ minimo: 10, melhores: { length: 4 }, piores: { length: 1 } });
    expect(extremosDasStrats([uma('uma vez', 1, 1), uma('duas', 0, 2)])).toEqual({ minimo: 3, melhores: [], piores: [] });
    expect(extremosDasStrats([])).toEqual({ minimo: 3, melhores: [], piores: [] });
  });

  it('o mínimo escolhido no filtro vale como está', () => {
    const strats = [...boas(4, 12), ...ruins(3, 12), uma('sorte', 3, 3)];
    expect(extremosDasStrats(strats, 3).melhores).toHaveLength(5);
    expect(extremosDasStrats(strats, 10)).toMatchObject({ minimo: 10, melhores: { length: 4 } });
  });

  it('round ainda sem W nem L não conta: nem para o mínimo, nem contra a strat', () => {
    const semResultado = { ...uma('nova', 0, 20), l: 0, winPctDecididos: 0 };
    const invicta = { ...uma('invicta', 10, 30), l: 0, winPctDecididos: 1 };
    expect(extremosDasStrats([semResultado, invicta], 10)).toMatchObject({ melhores: [{ strat: 'invicta' }], piores: [] });
  });
});

it('cada lado só com as strats dele, na mesma ordem, e nenhuma fica de fora', () => {
  const { strats } = contasDasStrats(dados, {});
  const [atk, def] = [doLado(strats, 'atk'), doLado(strats, 'def')];
  expect(atk).toEqual(contasDasStrats(dados, {}, 'atk').strats);
  expect(def).toEqual(contasDasStrats(dados, {}, 'def').strats);
  expect(atk.length + def.length).toBe(strats.length);
  expect(Math.min(atk.length, def.length)).toBeGreaterThan(0);
});

describe('a busca', () => {
  const { strats } = contasDasStrats(dados, {});
  it('acha pelo nome, pelo mapa e pelo bomb, sem ligar para maiúscula, e todas as palavras contam', () => {
    const s = strats[0]!;
    const achadas = buscarStrats(strats, `  ${s.mapa.toUpperCase()}  ${s.strat.toLowerCase()} `);
    expect(achadas).toContain(s);
    expect(achadas.every((x) => x.mapa === s.mapa)).toBe(true);
    expect(buscarStrats(strats, '')).toHaveLength(strats.length);
    expect(buscarStrats(strats, `${s.strat} nada disso`)).toEqual([]);
  });
});

it('o período vai do primeiro ao último round do filtro', () => {
  const dias = dados.rounds.flatMap((r) => (r.dia !== null && r.lado !== null && r.tier !== null ? [r.dia] : []));
  expect(diasDasStrats(dados, {})).toEqual({ inicio: Math.min(...dias), fim: Math.max(...dias) });
  const { bomb, lado } = contasDasStrats(dados, {}).strats[0]!;
  const doBomb = dados.rounds.flatMap((r) => (r.dia !== null && r.lado === lado && r.tier !== null && r.bomb === bomb ? [r.dia] : []));
  expect(diasDasStrats(dados, {}, lado, bomb)).toEqual({ inicio: Math.min(...doBomb), fim: Math.max(...doBomb) });
});
