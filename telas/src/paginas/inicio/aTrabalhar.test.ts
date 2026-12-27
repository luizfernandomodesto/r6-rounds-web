/** "Strats To Work On" e "Maps To Work On": as regras do analista, conferidas com a conta refeita round a round. */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { bombCurto, type Lado, lerPlanilha, type Round } from '../../../../shared/painel/src/index.ts';
import { paraAsContas, SEM_FILTRO } from '../../nucleo/filtros';
import { soDoPool } from '../../nucleo/pool';
import type { Strat } from '../strats/contas';
import { LADOS, mapasATrabalhar, MINIMO_DE_ROUNDS, repartir, stratsATrabalhar } from './aTrabalhar';
import { contasDoInicio, FILTRO_DA_HOME } from './contas';

/** Strats que se repetem, para a ordem ter o que ordenar. */
function inventados(semente: number) {
  const d = soDoPool(lerPlanilha(inventar({ mapas: 90, semente, estranhezas: true }).tabelas));
  return { ...d, rounds: d.rounds.map((r, i) => (r.strat ? { ...r, strat: i % 3 ? 'Default' : 'Fast' } : r)) };
}
const dia = (n: number) => new Date((n - 25_569) * 86_400_000).toISOString().slice(0, 10);
const CASOS = [23, 25].flatMap((semente) => {
  const dados = inventados(semente);
  const ultimo = Math.max(...dados.rounds.map((r) => r.dia ?? 0));
  return [
    { nome: `tudo (${semente})`, dados, filtro: paraAsContas(SEM_FILTRO), de: 0 },
    { nome: `30 dias (${semente})`, dados, filtro: paraAsContas({ ...SEM_FILTRO, inicio: dia(ultimo - 29), fim: dia(ultimo) }), de: ultimo - 29 },
  ];
});

const pct = (rs: readonly Round[]) => {
  const w = rs.filter((r) => r.resultado === 'W').length;
  const n = w + rs.filter((r) => r.resultado === 'L').length;
  return { w, n, valor: n ? w / n : 0 };
};
const fraca = (x: { n: number; valor: number }) => x.n >= MINIMO_DE_ROUNDS && Math.round(100 * x.valor) < 50;

describe.each(CASOS)('$nome', ({ dados, filtro, de }) => {
  const rounds = dados.rounds.filter((r) => r.tier !== null && r.situacao === 'normal' && (r.dia ?? 0) >= de);
  const doBomb = (mapa: string, lado: Lado, nome: string) => rounds.filter((r) => r.mapa === mapa && r.lado === lado && bombCurto(r.bomb) === nome);
  const { mapas } = contasDoInicio(dados, filtro);

  it('strats: só as abaixo de 50%, a mais jogada primeiro e, no empate, a de pior winrate', () => {
    const listas = stratsATrabalhar(dados, filtro);
    for (const lado of LADOS) {
      const chaves = new Set(rounds.filter((r) => r.strat && r.lado === lado).map((r) => [r.mapa, lado, r.bomb, r.strat].join('|').toLowerCase()));
      const mao = [...chaves].filter((c) => fraca(pct(rounds.filter((r) => [r.mapa, r.lado, r.bomb, r.strat].join('|').toLowerCase() === c))));
      expect(listas[lado].map((s) => s.chave).sort()).toEqual(mao.sort());
      expect(listas[lado].length).toBeGreaterThan(2);
      listas[lado].slice(1).forEach((s, i) => {
        const antes = listas[lado][i]!;
        expect(antes.vezes > s.vezes || (antes.vezes === s.vezes && antes.winPctDecididos <= s.winPctDecididos)).toBe(true);
      });
    }
  });

  it('mapas: os que têm um lado ou um bomb abaixo de 50%, só com o lado do problema, e os números de cada round', () => {
    const lista = mapasATrabalhar(dados, filtro, mapas);
    const esperados = mapas.flatMap((m) =>
      LADOS.flatMap((lado) => {
        const nomes = [...new Set(rounds.filter((r) => r.mapa === m.mapa && r.lado === lado && r.bomb && r.bomb !== '?').map((r) => bombCurto(r.bomb)))];
        const bombs = nomes.filter((n) => fraca(pct(doBomb(m.mapa, lado, n))));
        const taxa = pct(rounds.filter((r) => r.mapa === m.mapa && r.lado === lado));
        return bombs.length || fraca(taxa) ? [`${m.mapa} ${lado} ${taxa.w}/${taxa.n}: ${bombs.sort().join(', ')}`] : [];
      }),
    );
    expect(lista.flatMap((m) => m.lados.map((l) => `${m.mapa} ${l.lado} ${l.taxa.w}/${l.taxa.n}: ${l.bombs.map((b) => b.nome).sort().join(', ')}`)).sort()).toEqual(esperados.sort());
    for (const m of lista) for (const l of m.lados) for (const b of l.bombs) expect(b.taxa).toEqual(pct(doBomb(m.mapa, l.lado, b.nome)));
    expect(lista.length).toBeGreaterThan(2);
  });

  it('mapas: mais bombs abaixo de 50% primeiro; no empate, o lado de pior winrate; o ataque antes da defesa', () => {
    const lista = mapasATrabalhar(dados, filtro, mapas);
    const nota = (m: (typeof lista)[number]) => ({ bombs: m.lados.reduce((s, l) => s + l.bombs.length, 0), pior: Math.min(...m.lados.map((l) => l.taxa.valor)) });
    lista.slice(1).forEach((m, i) => {
      const [antes, depois] = [nota(lista[i]!), nota(m)];
      expect(antes.bombs > depois.bombs || (antes.bombs === depois.bombs && antes.pior <= depois.pior)).toBe(true);
    });
    for (const m of lista) {
      if (m.lados.length === 2) expect(m.lados.map((l) => l.lado)).toEqual(['atk', 'def']);
      for (const l of m.lados) l.bombs.slice(1).forEach((b, i) => expect(l.bombs[i]!.taxa.valor).toBeLessThanOrEqual(b.taxa.valor));
    }
  });
});

describe('quantas strats de cada lado cabem', () => {
  const com = (atk: number, def: number) => ({ atk: Array<Strat>(atk), def: Array<Strat>(def) });

  it('metade para cada lado, e o que um não usa fica para o outro', () => {
    expect(repartir(com(9, 9), 6)).toEqual({ atk: 3, def: 3 });
    expect(repartir(com(9, 1), 6)).toEqual({ atk: 5, def: 1 });
    expect(repartir(com(0, 9), 6)).toEqual({ atk: 0, def: 6 });
    expect(repartir(com(2, 9), 6)).toEqual({ atk: 2, def: 4 });
    expect(repartir(com(1, 2), 6)).toEqual({ atk: 1, def: 2 });
    expect(repartir(com(0, 0), 6)).toEqual({ atk: 0, def: 0 });
  });
});

it('a Home olha só os últimos 30 dias, contando hoje, sem outro filtro', () => {
  expect(FILTRO_DA_HOME).toEqual({ ...SEM_FILTRO, periodo: '30' });
  expect(paraAsContas(FILTRO_DA_HOME, new Date('2031-03-31T12:00:00'))).toEqual(paraAsContas({ ...SEM_FILTRO, periodo: '30' }, new Date('2031-03-31T12:00:00')));
});
