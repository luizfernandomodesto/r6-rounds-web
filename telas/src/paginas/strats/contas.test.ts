/** A aba Strats: cada linha tem que sair igual à contagem feita de novo, à mão, direto na tabela inventada. */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { type FiltroBase, lerPlanilha, painelStratsStats } from '../../../../shared/painel/src/index.ts';
import { buscarStrats, contasDasStrats, destaquesDasStrats, diasDasStrats, MINIMO_DO_DESTAQUE, roundsDaStrat, type Strat } from './contas';

const remessa = inventar({ mapas: 90, semente: 23 });
const dados = lerPlanilha(remessa.tabelas);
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
    const { bomb } = strats[0]!;
    expect(contasDasStrats(dados, filtro, '', bomb).strats).toEqual(strats.filter((s) => s.bomb === bomb));
  });

  it('são as mesmas do cartão de Maps', () => {
    const { mapa } = strats[0]!;
    const p = painelStratsStats(dados, { ...filtro, mapa });
    expect(strats.filter((s) => s.mapa === mapa)).toHaveLength(p.atk.length + p.def.length);
  });
});

const uma = (strat: string, w: number, vezes: number): Strat => ({ ...contasDasStrats(dados, {}).strats[0]!, strat, chave: strat, w, l: vezes - w, vezes, winPct: w / vezes, winPctDecididos: w / vezes });

describe('os destaques', () => {
  it('a melhor e a pior precisam do mínimo de vezes; no empate vale a mais feita', () => {
    const strats = [uma('muita', 10, 20), uma('sorte', 2, 2), uma('boa', 9, 10), uma('boa menor', 4.5, 5), uma('ruim', 1, 6), uma('azar', 0, MINIMO_DO_DESTAQUE - 1)];
    const { melhor, pior, maisFeita } = destaquesDasStrats(strats);
    expect([melhor?.strat, pior?.strat, maisFeita?.strat]).toEqual(['boa', 'ruim', 'muita']);
  });

  it('round que ainda não tem W nem L não faz uma strat ser a pior', () => {
    const semResultado = { ...uma('nova', 0, 9), l: 0, winPctDecididos: 0 };
    expect(destaquesDasStrats([semResultado, uma('boa', 9, 10), uma('ruim', 1, 6)])).toMatchObject({ melhor: { strat: 'boa' }, pior: { strat: 'ruim' } });
  });

  it('os rounds sem W nem L não contam contra quem nunca perdeu', () => {
    const invicta = { ...uma('invicta', MINIMO_DO_DESTAQUE, 20), l: 0, winPctDecididos: 1 };
    expect(destaquesDasStrats([invicta, uma('outra', 2, MINIMO_DO_DESTAQUE)])).toMatchObject({ melhor: { strat: 'invicta' }, pior: { strat: 'outra' } });
  });

  it('com uma só não há pior, e sem o mínimo só a mais feita aparece', () => {
    expect(destaquesDasStrats([uma('boa', 9, 10)]).pior).toBeNull();
    expect(destaquesDasStrats([uma('sorte', 2, 2)])).toMatchObject({ melhor: null, pior: null, maisFeita: { strat: 'sorte' } });
    expect(destaquesDasStrats([])).toEqual({ melhor: null, pior: null, maisFeita: null });
  });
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
