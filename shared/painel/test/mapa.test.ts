/**
 * As contas das telas de mapa e de comparação, conferidas de dois jeitos: contra os painéis da planilha e contando
 * de novo, à mão, direto nas tabelas inventadas (texto por texto, sem usar o motor).
 */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../ferramentas/inventar.ts';
import {
  bansDoMapa,
  compararJogadores,
  derrotasRecentes,
  kdDoTime,
  MEDIDAS,
  perfilDoJogador,
  roundsDosBombs,
  serieDoMapa,
} from '../src/analises/index.ts';
import { lerPlanilha, painelBombStats, painelHomepage, painelIndividualStats, tabelaDeMapas, type FiltroBase } from '../src/index.ts';

const remessa = inventar({ mapas: 60, semente: 4, estranhezas: true });
const dados = lerPlanilha(remessa.tabelas);
const MAPAS = [...new Set(dados.rounds.map((r) => r.mapa))].sort();

const [titulosDosRounds, ...linhasDosRounds] = remessa.tabelas.rounds!.linhas as string[][];
const coluna = (nome: string) => titulosDosRounds!.findIndex((t) => String(t).replace(/\s+/g, ' ').trim().toLowerCase() === nome);
const C = { mapa: coluna('map'), bomb: coluna('bomb'), lado: coluna('side'), wl: coluna('w or l'), tier: coluna('tier'), duelo: coluna('opk or opd'), data: coluna('date') };
const linhasDaHomepage = (remessa.tabelas.mapas!.linhas as string[][]).slice(1);
const dia = (mdy: string) => Number(`20${mdy.slice(6, 8)}${mdy.slice(0, 2)}${mdy.slice(3, 5)}`);

const FILTROS: [string, FiltroBase, (tier: string, data: string) => boolean][] = [
  ['sem filtro', {}, (tier) => tier !== ''],
  ['só tier 2', { tiers: { 1: false, 2: true, 3: false } }, (tier) => tier === '2'],
  ['desde 01/15/31', { inicio: '2031-01-15' }, (tier, data) => tier !== '' && dia(data) >= 20310115],
];

describe.each(FILTROS)('mapa: %s', (_nome, filtro, entra) => {
  it('a série por treino soma o mesmo que a linha da Homepage e que a contagem na tabela', () => {
    for (const mapa of MAPAS) {
      const serie = serieDoMapa(dados, mapa, filtro);
      const soma = (lado: 'atk' | 'def') => ({
        w: serie.reduce((s, p) => s + (p[lado]?.w ?? 0), 0),
        n: serie.reduce((s, p) => s + (p[lado]?.n ?? 0), 0),
      });
      const linha = painelHomepage(dados, { ...filtro, mapas: [mapa] }).mapas[0]!;
      expect([mapa, soma('atk')]).toEqual([mapa, { w: linha.atk.w, n: linha.atk.w + linha.atk.l }]);
      expect([mapa, soma('def')]).toEqual([mapa, { w: linha.def.w, n: linha.def.w + linha.def.l }]);
      const duelos = { w: serie.reduce((s, p) => s + p.duelos.w, 0), n: serie.reduce((s, p) => s + p.duelos.n, 0) };
      expect([mapa, duelos]).toEqual([mapa, { w: linha.duelos.geral.opk, n: linha.duelos.geral.opk + linha.duelos.geral.opd }]);

      // contando na mão: placares da aba Homepage (colunas 5, 6 = ataque)
      const doMapa = linhasDaHomepage.filter((l) => l[4] === mapa && entra(l[3]!, l[1]!));
      expect([mapa, soma('atk').w]).toEqual([mapa, doMapa.reduce((s, l) => s + Number(l[5]), 0)]);
      expect([mapa, soma('atk').n]).toEqual([mapa, doMapa.reduce((s, l) => s + Number(l[5]) + Number(l[6]), 0)]);
      // um ponto por treino (dia + adversário), do mais antigo para o mais novo
      expect([mapa, serie.length]).toEqual([mapa, new Set(doMapa.map((l) => `${l[1]}|${l[2]}`)).size]);
      expect(serie.map((p) => p.dia)).toEqual(serie.map((p) => p.dia).toSorted((a, b) => a! - b!));
    }
  });

  it('os rounds de cada bomb dão o mesmo W e L da Bomb Stats e da contagem na tabela', () => {
    for (const mapa of MAPAS) {
      const painel = painelBombStats(dados, filtro).mapas.find((m) => m.mapa === mapa)!;
      const rounds = roundsDosBombs(dados, mapa, filtro);
      for (const [lado, linhas] of [['atk', painel.atk], ['def', painel.def]] as const) {
        for (const linha of linhas) {
          const meus = rounds.find((x) => x.lado === lado && x.bomb === linha.bomb)?.resultados ?? [];
          expect([mapa, lado, linha.bomb, meus.filter((x) => x === 'W').length, meus.filter((x) => x === 'L').length, meus.length]).toEqual([
            mapa, lado, linha.bomb, linha.w, linha.l, linha.rounds,
          ]);
          // a planilha não conta um ou outro bomb (o painel avisa em naoContados): aqui também não
          if (linha.naoContados !== undefined) continue;
          const naMao = linhasDosRounds.filter(
            (l) => l[C.bomb] === linha.bomb && l[C.lado] === (lado === 'atk' ? 'Attack' : 'Defense') && entra(l[C.tier]!, l[C.data]!),
          );
          expect([linha.bomb, lado, meus]).toEqual([linha.bomb, lado, naMao.map((l) => l[C.wl])]);
        }
      }
    }
  });

  it('os bans são os das colunas da Homepage, contados por mapa jogado', () => {
    for (const mapa of MAPAS) {
      const bans = bansDoMapa(tabelaDeMapas(dados, { ...filtro, mapa }));
      // ataque: nossos nas colunas 8, 10, 12; deles em 14, 16, 18; defesa: nossos em 23, 25, 27; deles em 29, 31, 33
      const doMapa = linhasDaHomepage.filter((l) => l[4] === mapa && (filtro.tiers ? entra(l[3]!, l[1]!) : filtro.inicio ? dia(l[1]!) >= 20310115 : true));
      const contar = (colunas: number[]) => {
        const m = new Map<string, number>();
        for (const l of doMapa) for (const c of colunas) m.set(l[c]!, (m.get(l[c]!) ?? 0) + 1);
        return Object.fromEntries(m);
      };
      const comoObjeto = (lista: { operador: string; vezes: number }[]) => Object.fromEntries(lista.map((b) => [b.operador, b.vezes]));
      expect([mapa, comoObjeto(bans.atk.nossos)]).toEqual([mapa, contar([8, 10, 12])]);
      expect([mapa, comoObjeto(bans.atk.deles)]).toEqual([mapa, contar([14, 16, 18])]);
      expect([mapa, comoObjeto(bans.def.nossos)]).toEqual([mapa, contar([23, 25, 27])]);
      expect([mapa, comoObjeto(bans.def.deles)]).toEqual([mapa, contar([29, 31, 33])]);
      expect(bans.atk.mapas).toBe(doMapa.length);
    }
  });

  it('as últimas derrotas são os rounds perdidos mais novos do mapa', () => {
    for (const mapa of MAPAS) {
      const minhas = derrotasRecentes(dados, mapa, filtro, 3);
      const naMao = linhasDosRounds
        .map((l, i) => ({ l, i }))
        .filter(({ l }) => l[C.mapa] === mapa && l[C.wl] === 'L' && entra(l[C.tier]!, l[C.data]!))
        .sort((a, b) => dia(b.l[C.data]!) - dia(a.l[C.data]!) || b.i - a.i)
        .slice(0, 3)
        .map(({ i }) => i);
      expect([mapa, minhas]).toEqual([mapa, naMao]);
    }
  });
});

describe('comparação entre jogadores', () => {
  const painel = painelIndividualStats(dados);

  it('são os números da Individual Stats, e o maior de cada medida vale 1', () => {
    for (const grupo of [painel.total.geral, painel.total.atk, ...painel.mapas.map((m) => m.def)]) {
      const lista = compararJogadores(grupo);
      lista.forEach((c, i) => {
        const l = grupo.jogadores[i]!;
        expect(c.jogador).toBe(l.jogador);
        if (grupo.roundsComKills) expect([c.valores.kd, c.valores.kpr, c.valores.srv, c.valores.kost]).toEqual([l.kd, l.kpr, l.srv, l.kost]);
        expect(c.valores.duelos).toBe(l.opk + l.opd ? l.opk / (l.opk + l.opd) : null);
      });
      for (const m of MEDIDAS) {
        const escalas = lista.map((c) => c.escala[m]).filter((x): x is number => x !== null);
        if (escalas.length) expect(Math.max(...escalas)).toBeCloseTo(1, 10);
      }
    }
  });

  it('a média do time é a mesma da tela do jogador', () => {
    const perfil = perfilDoJogador(dados, painel.total.geral.jogadores[0]!.jogador)!;
    expect(kdDoTime(painel.total.geral)).toBe(perfil.kd.time);
  });

  it('sem rounds com kills não há número', () => {
    const vazio = painelIndividualStats(dados, { inicio: '2040-01-01' }).total.geral;
    expect(compararJogadores(vazio).every((c) => MEDIDAS.every((m) => c.valores[m] === null && c.escala[m] === null))).toBe(true);
    expect(kdDoTime(vazio)).toBeNull();
  });
});
