/**
 * A tela de um jogador: quem ela mostra, e se os números saem iguais aos da planilha e à contagem feita de novo, à mão,
 * direto nas tabelas inventadas (texto por texto, sem usar o motor).
 */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { anexarOponentes } from '../../../../shared/painel/src/analises/index.ts';
import { lerPlanilha, painelIndividualStats, type FiltroBase } from '../../../../shared/painel/src/index.ts';
import { camposDeNumeros } from '../../componentes/camposDeNumeros';
import { TODOS_OS_JOGADORES } from '../../nucleo/destinos';
import { porCento } from '../../nucleo/formatos';
import { soDosMapas } from '../../nucleo/pool';
import { lerLado } from '../../nucleo/useFiltroDeLado';
import { contasDoJogador, escolherJogador, type LadoDaTela, maiorRating, type MapaDoJogador, mapasDoJogador, ordenarPorRating } from './contas';

const remessa = inventar({ mapas: 60, semente: 11 });
const dados = anexarOponentes(lerPlanilha(remessa.tabelas), remessa.tabelas);
const nomes = dados.jogadores.map((j) => j.nome);

const [titulos, ...linhas] = remessa.tabelas.rounds.linhas;
const [titulosDosLances, ...lances] = remessa.tabelas.eventos.linhas;
const RELOGIO = titulosDosLances!.indexOf('Clock');
const coluna = (nome: string) => {
  const i = titulos!.indexOf(nome);
  if (i < 0) throw new Error(`sem a coluna ${nome}`);
  return i;
};
const C = { data: coluna('Date'), time: coluna('Team Name'), mapa: coluna('Map'), numero: coluna('Round \nNumber'), tier: coluna('Tier'), lado: coluna('Side'), duelo: coluna('OPK OR \nOPD'), quem: coluna('Player'), wl: coluna('W OR L') };
const dia = (mdy: string) => Number(`20${mdy.slice(6, 8)}${mdy.slice(0, 2)}${mdy.slice(3, 5)}`);
const segundos = (relogio: string) => Number(relogio.split(':')[0]) * 60 + Number(relogio.split(':')[1]);
const chaveDoRound = (l: string[]) => [l[C.data], l[C.time], l[C.mapa], l[C.numero]].join('|');
const lancesDoRound = new Map<string, string[][]>();
for (const e of lances) {
  const k = [e[0], e[1], e[2], e[3]].join('|');
  lancesDoRound.set(k, [...(lancesDoRound.get(k) ?? []), e]);
}

const FILTROS: [string, FiltroBase, (tier: string, data: string) => boolean][] = [
  ['sem filtro', {}, (tier) => tier !== ''],
  ['só tier 2', { tiers: { 1: false, 2: true, 3: false } }, (tier) => tier === '2'],
  ['desde 01/15/31', { inicio: '2031-01-15' }, (tier, data) => tier !== '' && dia(data) >= 20310115],
];
const LADOS: [LadoDaTela, string | null][] = [
  ['', null],
  ['atk', 'Attack'],
  ['def', 'Defense'],
];

describe('quem a tela de jogadores mostra', () => {
  it('o do endereço, depois o ligado à conta, depois o lembrado; nome que não existe não vale', () => {
    for (const temTodos of [true, false]) {
      expect(escolherJogador(dados, nomes[3]!, nomes[1]!, nomes[2]!, temTodos)).toBe(3);
      expect(escolherJogador(dados, '', nomes[1]!, nomes[2]!, temTodos)).toBe(1);
      expect(escolherJogador(dados, '', null, nomes[2]!, temTodos)).toBe(2);
      expect(escolherJogador(dados, 'Ninguem', 'Fulano', nomes[4]!, temTodos)).toBe(4);
    }
  });

  it('"All": pelo endereço ou lembrado; é também o que abre quando ninguém foi escolhido', () => {
    expect(escolherJogador(dados, TODOS_OS_JOGADORES, nomes[1]!, nomes[2]!, true)).toBe(TODOS_OS_JOGADORES);
    expect(escolherJogador(dados, '', null, TODOS_OS_JOGADORES, true)).toBe(TODOS_OS_JOGADORES);
    expect(escolherJogador(dados, '', nomes[1]!, TODOS_OS_JOGADORES, true)).toBe(1);
    expect(escolherJogador(dados, '', null, null, true)).toBe(TODOS_OS_JOGADORES);
    expect(escolherJogador(dados, 'Ninguem', null, null, true)).toBe(TODOS_OS_JOGADORES);
  });

  it('conta que não vê a tabela de todos: "All" não vale, e sem ninguém escolhido a tela pede para escolher', () => {
    expect(escolherJogador(dados, TODOS_OS_JOGADORES, nomes[1]!, null, false)).toBe(1);
    expect(escolherJogador(dados, '', null, TODOS_OS_JOGADORES, false)).toBeNull();
    expect(escolherJogador(dados, '', null, null, false)).toBeNull();
  });

  it('Kills Per Round e a sobrevivência: o round que ainda não tem kills na planilha não conta como round com 0', () => {
    // metade dos rounds em branco, como os que ainda não foram preenchidos
    const rounds = dados.rounds.map((r, i) => (i % 2 ? { ...r, kills: r.kills.map(() => null), mortes: r.mortes.map(() => 0 as const) } : r));
    const comBrancos = { ...dados, rounds };
    const painel = painelIndividualStats(comBrancos, {});
    nomes.forEach((nome, p) => {
      const c = contasDoJogador(comBrancos, {}, '', p, painel);
      expect(c.roundsComKills).toBeLessThan(c.rounds * 0.6);
      expect([nome, c.linha.kpr]).toEqual([nome, c.linha.kills / c.roundsComKills]);
      // cada round com kills acaba com ele vivo ou morto
      expect(c.linha.mortes / c.roundsComKills + c.linha.srv).toBeCloseTo(1, 10);
    });
    const c = contasDoJogador(comBrancos, {}, '', 0, painel);
    expect(c.objetivosDoTime).toBe(painel.total.geral.jogadores.reduce((s, l) => s + l.objetivos, 0));
  });

  it('o lado do endereço só aceita ataque ou defesa', () => {
    expect([lerLado('atk'), lerLado('def'), lerLado(''), lerLado('x')]).toEqual(['atk', 'def', '', '']);
  });
});

describe.each(FILTROS)('jogador: %s', (_nome, filtro, entra) => {
  const painel = painelIndividualStats(dados, filtro);

  it.each(LADOS)('lado "%s": kills, mortes, K/D, média do time e primeiros duelos batem com a contagem na tabela', (lado, escrito) => {
    const doFiltro = linhas.filter((l) => entra(l[C.tier]!, l[C.data]!) && (escrito === null || l[C.lado] === escrito));
    expect(doFiltro.length).toBeGreaterThan(50);
    const chaves = new Set(doFiltro.map(chaveDoRound));
    const contar = (nome: string) => ({
      kills: doFiltro.reduce((s, l) => s + Number(l[coluna(`${nome}\nKills`)]), 0),
      mortes: doFiltro.filter((l) => l[coluna(`${nome}\nDied`)] === '1').length,
    });
    const time = nomes.map(contar).reduce((s, x) => ({ kills: s.kills + x.kills, mortes: s.mortes + x.mortes }));

    nomes.forEach((nome, p) => {
      const c = contasDoJogador(dados, filtro, lado, p, painel);
      const meu = contar(nome);
      expect([nome, c.nome, c.rounds]).toEqual([nome, nome, doFiltro.length]);
      expect([nome, c.linha.kills, c.linha.mortes]).toEqual([nome, meu.kills, meu.mortes]);
      expect(c.linha.kd).toBeCloseTo(meu.kills / meu.mortes, 10);
      expect(c.medias.kd).toBeCloseTo(time.kills / time.mortes, 10);
      // o Rating do time é a média dos cinco
      expect(c.medias.rating).toBeCloseTo(painel.total[lado || 'geral'].jogadores.reduce((s, x) => s + x.rating, 0) / nomes.length, 10);
      // a tela mostra a mesma linha da aba Individual Stats
      expect(c.linha).toEqual(painel.total[lado || 'geral'].jogadores[p]);

      const duelos = (tipo: string) => doFiltro.filter((l) => l[C.duelo] === tipo && l[C.quem] === nome);
      expect([nome, c.aberturas.opk, c.aberturas.opd]).toEqual([nome, duelos('OPK').length, duelos('OPD').length]);

      // OPK Conversion e, logo depois, OPK Round Conversion: a do jogador na tabela, no cartão e na comparação, e a do time
      const parteGanha = (ganhos: number, todos: number) => (todos ? porCento(ganhos / todos, 0, 'en') : '-');
      const [opk, opd] = [duelos('OPK'), duelos('OPD')].map((x) => x.length) as [number, number];
      const grupo = painel.total[lado || 'geral'];
      const campos = camposDeNumeros(grupo.jogadores, grupo.roundsComKills, lado, 'en');
      const onde = campos.findIndex((x) => x.titulo.en === 'OPK Conversion');
      expect(campos.slice(onde - 2, onde + 2).map((x) => x.titulo.en)).toEqual(['OPK', 'OPD', 'OPK Conversion', 'OPK Round Conversion']);
      expect([nome, campos[onde]!.celula(c.linha)]).toEqual([nome, parteGanha(opk, opk + opd)]);
      expect([nome, campos[onde + 1]!.celula(c.linha)]).toEqual([nome, parteGanha(duelos('OPK').filter((l) => l[C.wl] === 'W').length, opk)]);
      const doTime = (tipo: string) => doFiltro.filter((l) => l[C.duelo] === tipo && nomes.includes(l[C.quem]!)).length;
      expect(campos[onde]!.time).toBe(parteGanha(doTime('OPK'), doTime('OPK') + doTime('OPD')));
      expect(c.medias.duelos).toBeCloseTo(doTime('OPK') / (doTime('OPK') + doTime('OPD')), 10);
      // e a comparação usa o mesmo time do cartão grande: um não diz "acima" onde o outro diz "abaixo"
      const eixo = c.eixos.find((x) => x.medida === 'duelos')!;
      expect([eixo.numero, eixo.numeroDaMedia]).toEqual([opk + opd ? opk / (opk + opd) : null, c.medias.duelos]);

      // as tags: os rounds com o OPK e com o OPD dele, ganhos e perdidos, e o Rating de cada lado, que não muda com o lado do filtro
      for (const [qual, tipo] of [['comOpk', 'OPK'], ['comOpd', 'OPD']] as const) {
        const com = (wl: string) => duelos(tipo).filter((l) => l[C.wl] === wl).length;
        expect([nome, tipo, c.aberturas[qual]]).toEqual([nome, tipo, { w: com('W'), l: com('L') }]);
        expect(c.noTempo[qual].length > 0).toBe(com('W') + com('L') > 0);
        expect(c.noTempo[qual].every((x) => x >= 0 && x <= 1)).toBe(true);
      }
      for (const qual of ['atk', 'def'] as const) {
        const doLado = painel.total[qual].jogadores;
        expect([c.lados[qual].rating, c.lados[qual].time]).toEqual([doLado[p]!.rating, doLado.reduce((s, x) => s + x.rating, 0) / nomes.length]);
        expect(c.lados[qual].tendencia.length).toBeGreaterThan(1);
      }
      if (lado) expect(c.lados[lado].rating).toBe(c.linha.rating);
      expect(c.medias.kpr).toBeCloseTo(grupo.jogadores.reduce((s, x) => s + x.kpr, 0) / nomes.length, 10);

      // a hora média do primeiro duelo: a primeira kill ou morte de cada um desses rounds, quando tem relógio
      const horas = [...duelos('OPK'), ...duelos('OPD')]
        .map((l) => lancesDoRound.get(chaveDoRound(l))!.find((e) => e[8] !== 'Plant')!)
        .filter((e) => e[RELOGIO] !== '')
        .map((e) => segundos(e[RELOGIO]!));
      if (!horas.length) expect(c.relogioDoDuelo).toBeNull();
      else {
        expect([nome, c.relogioDoDuelo!.rounds]).toEqual([nome, horas.length]);
        expect(c.relogioDoDuelo!.media).toBeCloseTo(horas.reduce((s, h) => s + h, 0) / horas.length, 8);
      }

      // o mapa de duelos tem uma bolinha para cada kill e cada morte dele
      const dele = lances.filter((e) => e[7] === nome && e[8] !== 'Plant' && chaves.has([e[0], e[1], e[2], e[3]].join('|')));
      expect([nome, c.duelos.length]).toEqual([nome, dele.length]);

      // a lista por mapa: os três Ratings de cada mapa, os mesmos com ou sem lado no filtro
      const mapas = mapasDoJogador(dados, filtro, p, painel);
      expect(mapasDoJogador(dados, filtro, p)).toEqual(mapas);
      const comKills = new Set(linhas.filter((l) => entra(l[C.tier]!, l[C.data]!) && l[coluna(`${nome}\nKills`)] !== '').map((l) => l[C.mapa]));
      expect(new Set(mapas.map((m) => m.mapa))).toEqual(comKills);
      expect(mapas).toHaveLength(comKills.size);
      // num mapa sozinho, cada Rating da lista é o do cartão com o filtro nesse mapa e nesse lado, e a marca é a média do time ali
      const chaveDoLado = lado || 'geral';
      for (const m of mapas) {
        const soEle = contasDoJogador(soDosMapas(dados, (x) => x === m.mapa), filtro, lado, p);
        expect([m.mapa, m[chaveDoLado].rating]).toEqual([m.mapa, soEle.medias.rating === null ? null : soEle.linha.rating]);
        expect(m[chaveDoLado].time).toBeCloseTo(soEle.medias.rating ?? 0, 10);
      }
    });
  });
});

describe('a ordem do Rating por mapa', () => {
  const mapa = (nome: string, atk: number | null, def: number | null, geral: number): MapaDoJogador => ({ mapa: nome, atk: { rating: atk, time: 1 }, def: { rating: def, time: 1 }, geral: { rating: geral, time: 1 } });
  const mapas = [mapa('Anil', 1.2, 0.9, 1.05), mapa('Bege', null, 1.4, 1.4), mapa('Coral', 0.8, 1.4, 1.1), mapa('Dourado', 1.2, 1.1, 1.15)];
  const nomesNaOrdem = (id: string, sentido: 'ascending' | 'descending') => ordenarPorRating(mapas, { id, sentido }).map((m) => m.mapa).join(' ');

  it('começa do maior no total, ou no lado do filtro', () => {
    expect(maiorRating('')).toEqual({ id: 'geral', sentido: 'descending' });
    expect(maiorRating('def')).toEqual({ id: 'def', sentido: 'descending' });
  });

  it('ordena pelo ataque, pela defesa, pelo total ou pelo nome; no empate, pelo total; sem Rating no lado, no fim nos dois sentidos', () => {
    expect(nomesNaOrdem('geral', 'descending')).toBe('Bege Dourado Coral Anil');
    expect(nomesNaOrdem('geral', 'ascending')).toBe('Anil Coral Dourado Bege');
    expect(nomesNaOrdem('atk', 'descending')).toBe('Dourado Anil Coral Bege');
    expect(nomesNaOrdem('atk', 'ascending')).toBe('Coral Dourado Anil Bege');
    expect(nomesNaOrdem('def', 'descending')).toBe('Bege Coral Dourado Anil');
    expect(nomesNaOrdem('mapa', 'ascending')).toBe('Anil Bege Coral Dourado');
    expect(nomesNaOrdem('mapa', 'descending')).toBe('Dourado Coral Bege Anil');
  });
});
