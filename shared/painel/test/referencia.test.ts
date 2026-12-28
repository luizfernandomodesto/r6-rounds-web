/**
 * O motor contra uma conta ingênua: as mesmas perguntas, respondidas varrendo as tabelas cruas do gerador,
 * uma célula de cada vez, sem usar nada de src/. Se os dois erram, erram juntos por acaso.
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { gerar, JOGADORES, sorteio, TIMES } from '../fixtures/gerador/gerador.ts';
import {
  CATALOGO, lerPlanilha, painelBombStats, painelHomepage, painelIndividualStats, painelRelogio, painelRoundTracker, painelStratsStats,
  type Celula, type FiltroBase, type Lado,
} from '../src/index.ts';

const { abas } = gerar({ semente: 2026, mapas: 120, comRelogio: 0.6 });
const dados = lerPlanilha(abas);

const [titulos, ...linhas] = abas['Dados das Taticas'] as [Celula[], ...Celula[][]];
const col = (t: string): number => titulos.indexOf(t);
const C = {
  time: col('Team Name'), tier: col('Tier'), mapa: col('Map'), bomb: col('Bomb'), lado: col('Side'), strat: col('Strat'), wl: col('W OR L'),
  dia: col('Date'), duelo: col('OPK OR \nOPD'), quem: col('Player'),
};
const t = (l: Celula[], i: number): string => String(l[i] ?? '');
const iso = (d: string): string => (/^\d\d\/\d\d\/\d\d$/.test(d) ? `20${d.slice(6)}-${d.slice(0, 5).replace('/', '-')}` : '');

interface Filtro { inicio: string; fim: string; porAdversario: boolean; adversario: string; tiers: { 1: boolean; 2: boolean; 3: boolean } }
function entra(l: Celula[], f: Filtro, nomeCru = false): boolean {
  const d = iso(t(l, C.dia));
  if (d === '' || d < f.inicio || d > f.fim) return false;
  const time = nomeCru ? t(l, C.time) : t(l, C.time).trim();
  if (f.porAdversario) return time === f.adversario;
  const x = t(l, C.tier);
  return (x === '1' || x === '2' || x === '3') && f.tiers[Number(x) as 1 | 2 | 3];
}
const quantos = (ls: Celula[][], ok: (l: Celula[]) => boolean): number => ls.filter(ok).length;
const soma = (ls: Celula[][], i: number): number => ls.reduce((s, l) => s + (/^\d+$/.test(t(l, i)) ? Number(t(l, i)) : 0), 0);
const marcadas = (ls: Celula[][], i: number): number => quantos(ls, (l) => t(l, i) === 'TRUE');

const NOME_DO_LADO: Record<Lado, string> = { atk: 'Attack', def: 'Defense' };

const r = sorteio(77);
const dias = [...new Set(linhas.map((l) => iso(t(l, C.dia))).filter((d) => d !== ''))].sort();
const de = <T>(l: readonly T[]): T => l[Math.floor(r() * l.length)] as T;
const filtros: Filtro[] = Array.from({ length: 40 }, (_, i) => {
  const [a, b] = i % 4 === 0 ? [dias[0], dias.at(-1)] : [de(dias), de(dias)].sort();
  return {
    inicio: a as string, fim: b as string, porAdversario: i % 3 === 1, adversario: de(TIMES),
    tiers: { 1: r() < 0.7, 2: r() < 0.7, 3: r() < 0.7 },
  };
});

describe.each(filtros.map((f, i) => [i, f] as const))('filtro sorteado %i', (_, f) => {
  const dentro = linhas.filter((l) => entra(l, f));
  const base: FiltroBase = f;

  it('Bomb Stats', () => {
    const p = painelBombStats(dados, base, { igualPlanilha: false });
    for (const m of p.mapas) for (const lado of ['atk', 'def'] as const) for (const b of m[lado]) {
      const ls = dentro.filter((l) => t(l, C.bomb) === b.bomb && t(l, C.lado) === NOME_DO_LADO[lado]);
      expect([b.rounds, b.w, b.l]).toEqual([ls.length, quantos(ls, (l) => /^w$/i.test(t(l, C.wl))), quantos(ls, (l) => /^l$/i.test(t(l, C.wl)))]);
      b.jogadores.forEach((j, n) => {
        const nome = JOGADORES[n]?.player;
        expect([j.opk, j.opd, j.kills, j.mortes, j.objetivos]).toEqual([
          quantos(ls, (l) => t(l, C.duelo) === 'OPK' && t(l, C.quem) === nome), quantos(ls, (l) => t(l, C.duelo) === 'OPD' && t(l, C.quem) === nome),
          soma(ls, col(`${JOGADORES[n]?.kills}\nKills`)), marcadas(ls, col(`${JOGADORES[n]?.kills}\nDied`)), marcadas(ls, col(`${JOGADORES[n]?.kills}\nObjective`)),
        ]);
      });
    }
  });

  it('Individual Stats', () => {
    const p = painelIndividualStats(dados, base);
    for (const bloco of [p.total, ...p.mapas]) for (const lado of [null, 'atk', 'def'] as const) {
      const ls = dentro.filter((l) => (bloco.mapa === null ? t(l, C.mapa) !== '' : t(l, C.mapa) === bloco.mapa) && (lado === null || t(l, C.lado) === NOME_DO_LADO[lado]));
      const g = lado === null ? bloco.geral : bloco[lado];
      const jogados = quantos(ls, (l) => JOGADORES.some((j) => t(l, col(`${j.kills}\nKills`)) !== '' || t(l, col(`${j.kills}\nDied`)) === 'TRUE'));
      expect([g.rounds, g.roundsComKills]).toEqual([ls.length, jogados]);
      g.jogadores.forEach((x, n) => {
        const j = JOGADORES[n];
        const k = soma(ls, col(`${j?.kills}\nKills`));
        const d = marcadas(ls, col(`${j?.kills}\nDied`));
        const meus = ls.filter((l) => t(l, C.quem) === j?.player && t(l, C.duelo) === 'OPK');
        expect([x.kills, x.mortes, x.opk, x.umContraX]).toEqual([k, d, meus.length, marcadas(ls, col(`${j?.x}\n1vX`))]);
        expect(x.kd).toBeCloseTo(d === 0 ? k : k / d, 10);
        if (jogados === 0) return expect([x.kpr, x.srv, x.kost]).toEqual([0, 0, 0]);
        const kpr = k / jogados;
        expect(x.kpr).toBeCloseTo(kpr, 10);
        expect(x.srv).toBeCloseTo(1 - d / jogados, 10);
        // o KOST conta round a round: matou, fez o objetivo ou saiu vivo (sem o nome dos adversários, não há troca)
        const comKills = ls.filter((l) => JOGADORES.some((o) => t(l, col(`${o.kills}\nKills`)) !== '' || t(l, col(`${o.kills}\nDied`)) === 'TRUE'));
        const kost = quantos(comKills, (l) => Number(t(l, col(`${j?.kills}\nKills`))) > 0 || t(l, col(`${j?.kills}\nObjective`)) === 'TRUE' || t(l, col(`${j?.kills}\nDied`)) !== 'TRUE');
        expect([x.kost, x.trocas]).toEqual([kost / jogados, 0]);
        expect(x.opkConversao).toBeCloseTo(meus.length === 0 ? 0 : quantos(meus, (l) => /^w$/i.test(t(l, C.wl))) / meus.length, 10);
      });
    }
  });

  it('Homepage', () => {
    const tabela = abas['(Scrim) Homepage'].slice(50).filter((l) => {
      const d = iso(t(l as Celula[], 1));
      return d >= f.inicio && d <= f.fim && (f.porAdversario ? l[2] === f.adversario : f.tiers[Number(l[3]) as 1 | 2 | 3]);
    });
    const p = painelHomepage(dados, base);
    for (const m of p.mapas) {
      const ls = tabela.filter((l) => l[4] === m.mapa).map((l) => [Number(l[5]), Number(l[6]), Number(l[20]), Number(l[21])] as const);
      const s = (i: 0 | 1 | 2 | 3): number => ls.reduce((x, l) => x + l[i], 0);
      expect([m.scrims, m.atk.w, m.atk.l, m.def.w, m.def.l]).toEqual([ls.length, s(0), s(1), s(2), s(3)]);
      const saldo = ls.map((l) => l[0] + l[2] - l[1] - l[3]);
      expect([m.wins, m.losses, m.draws]).toEqual([saldo.filter((x) => x > 0).length, saldo.filter((x) => x < 0).length, saldo.filter((x) => x === 0).length]);
      const rs = linhas.filter((l) => entra(l, f, true) && t(l, C.mapa) === m.mapa);
      for (const lado of ['atk', 'def'] as const) {
        const q = (d: string): number => quantos(rs, (l) => t(l, C.lado) === NOME_DO_LADO[lado] && t(l, C.duelo) === d);
        expect(m.duelos[lado]).toEqual({ opk: q('OPK'), opd: q('OPD') });
      }
    }
    expect(p.semanas.reduce((x, y) => x + y.mapas, 0)).toBe(p.mapas.reduce((x, y) => x + y.wins + y.losses + y.draws, 0));
  });

  it('Strats Stats e Round Tracker', () => {
    for (const { nome } of CATALOGO) {
      const p = painelStratsStats(dados, { ...base, mapa: nome });
      for (const lado of ['atk', 'def'] as const) {
        const ls = dentro.filter((l) => t(l, C.mapa) === nome && t(l, C.lado) === NOME_DO_LADO[lado]);
        expect(p[lado].reduce((x, y) => x + y.vezes, 0) + p.semStrat[lado]).toBe(ls.length);
        for (const x of p[lado]) expect(x.vezes).toBe(quantos(ls, (l) => t(l, C.bomb) === x.bomb && t(l, C.strat) === x.strat));
      }
    }
    const rs = painelRoundTracker(dados, { inicio: f.inicio, fim: f.fim, porAdversario: true, adversario: f.adversario, lado: 'atk' }).rounds;
    expect(rs).toHaveLength(quantos(linhas, (l) => entra(l, { ...f, porAdversario: true }) && t(l, C.lado) === 'Attack' && t(l, C.bomb) !== ''));
    expect(rs.every((x, i) => i === 0 || (x.dia ?? 0) <= (rs[i - 1]?.dia ?? 0))).toBe(true);
  });
});

it('as contas fecham entre os painéis', () => {
  const i = painelIndividualStats(dados);
  const relogio = painelRelogio(dados);
  // Kills da aba Kill Timings = kills da aba dos rounds, jogador por jogador (só os rounds com mapa).
  const semMapa = new Set(dados.rounds.filter((x) => x.mapa === '').map((x) => x.linha));
  JOGADORES.forEach((_, n) => {
    const nosRounds = dados.rounds.filter((x) => x.tier !== null && !semMapa.has(x.linha)).reduce((s, x) => s + (typeof x.kills[n] === 'number' ? x.kills[n] : 0), 0);
    expect(i.total.geral.jogadores[n]?.kills).toBe(nosRounds);
  });
  expect(relogio.linhas.comRelogio + relogio.linhas.depoisDoPlant + relogio.linhas.semHora).toBe(relogio.linhas.total);
  expect(dados.eventos.every((e) => e.round !== null)).toBe(true);
});

it('gerador: a mesma semente dá sempre os mesmos dados', () => {
  const marca = (x: unknown): string => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
  expect(marca(gerar({ semente: 5, mapas: 6 }))).toBe(marca(gerar({ semente: 5, mapas: 6 })));
  expect(marca(gerar({ semente: 5, mapas: 6 }))).not.toBe(marca(gerar({ semente: 6, mapas: 6 })));
});

// teste de relógio: numa máquina cheia uma medida solta estoura sem nada ter mudado, então tem até três tentativas
it('com um volume grande de dados, cada painel responde na hora', { retry: 2 }, () => {
  const grande = gerar({ semente: 9, mapas: 600, comRelogio: 1 }).abas;
  const cronometro = (f: () => unknown): number => {
    const ini = performance.now();
    f();
    return performance.now() - ini;
  };
  let d = lerPlanilha({});
  const leitura = cronometro(() => { d = lerPlanilha(grande); });
  expect(d.rounds.length).toBeGreaterThan(6000);
  expect(d.eventos.length).toBeGreaterThan(12_000);
  // Folga grande de propósito: na prática a leitura leva ~0,1 s e cada painel, 1 a 5 ms.
  expect(leitura).toBeLessThan(3000);
  for (const f of [
    () => painelHomepage(d), () => painelBombStats(d), () => painelIndividualStats(d), () => painelStratsStats(d, { mapa: 'Bank' }),
    () => painelRoundTracker(d), () => painelRelogio(d),
  ]) expect(cronometro(f)).toBeLessThan(300);
});
