import { describe, expect, it } from 'vitest';
import { inventar } from '../../../ferramentas/inventar';
import { lerPlanilha } from '../../../shared/painel/src/index.ts';
import { comMapas, corteDoEndereco, mapasDeFora, mapasDosDados, mapasDosNumeros, mapasPedidos, passaNoCorte, semFiltros, soDoPool, soDosMapas, soDosMarcados, tabelasDosMapas } from './pool';

const { tabelas } = inventar({ mapas: 60, semente: 11, estranhezas: true });
const dados = lerPlanilha(tabelas);
const doPool = soDoPool(dados);

describe('os mapas de fora do pool competitivo', () => {
  it('hoje é só o Consulate, e sem ele o resto continua inteiro', () => {
    expect(mapasDeFora(dados)).toEqual(['Consulate']);
    expect(mapasDeFora(doPool)).toEqual([]);
    expect(doPool.mapas).toEqual(dados.mapas.filter((m) => m.mapa !== 'Consulate'));
    expect(doPool.rounds).toEqual(dados.rounds.filter((r) => r.mapa !== 'Consulate'));
    expect(doPool.rounds.length).toBeLessThan(dados.rounds.length);
    expect(mapasDosNumeros(doPool)).not.toContain('Consulate');
    expect(mapasDosNumeros(dados)).toContain('Consulate');
    // sem nada para tirar, são os mesmos dados (as telas não refazem as contas)
    expect(soDoPool(doPool)).toBe(doPool);
  });

  it('cada kill continua no round dela', () => {
    const doRound = (d: typeof dados) => d.eventos.filter((e) => e.mapa !== 'Consulate').map((e) => [e.linha, e.round === null ? null : d.rounds[e.round]!.linha]);
    expect(doPool.eventos.some((e) => e.round !== null)).toBe(true);
    expect(doRound(doPool)).toEqual(doRound(dados));
    expect(doPool.eventos.some((e) => e.mapa === 'Consulate')).toBe(false);
  });

  it('a linha sem nome de mapa não some', () => {
    const semNome = { ...dados, mapas: [{ ...dados.mapas[0]!, mapa: '' }, ...dados.mapas] };
    expect(mapasDeFora(semNome)).toEqual(['Consulate']);
    expect(soDoPool(semNome).mapas[0]!.mapa).toBe('');
  });

  it('"NOT IN THE VOD" e "Not Played" não são mapas: a linha fica no pool e sai quando há mapas escolhidos', () => {
    const colunaDoMapa = tabelas.rounds.linhas[0]!.indexOf('Map');
    const marcas: Record<number, string> = { 3: 'NOT IN THE VOD', 4: 'Not Played' };
    const linhas = tabelas.rounds.linhas.map((l, i) => (marcas[i] ? l.map((c, k) => (k === colunaDoMapa ? marcas[i]! : c)) : l));
    const comMarcas = lerPlanilha({ ...tabelas, rounds: { ...tabelas.rounds, linhas } });
    const marcados = (d: typeof dados) => d.rounds.filter((r) => r.situacao !== 'normal').length;
    expect(marcados(comMarcas)).toBe(2);
    expect(mapasDosDados(comMarcas)).toEqual(mapasDosDados(dados));
    expect(mapasDeFora(comMarcas)).toEqual(['Consulate']);
    expect(marcados(soDoPool(comMarcas))).toBe(2);
    expect(marcados(soDosMapas(comMarcas, (m) => m === 'Labs'))).toBe(0);
  });

  it('as abas cruas perdem só as linhas dele, e o número das outras não muda', () => {
    const novas = tabelasDosMapas(tabelas, dados, doPool);
    for (const nome of ['mapas', 'rounds', 'eventos'] as const) {
      expect(novas[nome].linhas).toHaveLength(tabelas[nome].linhas.length);
      expect(novas[nome].linhas.some((l) => l.includes('Consulate'))).toBe(false);
      tabelas[nome].linhas.forEach((l, i) => {
        if (!l.includes('Consulate')) expect(novas[nome].linhas[i]).toEqual(l);
      });
    }
    expect(tabelasDosMapas(tabelas, dados, dados)).toBe(tabelas);
  });

  it('dois mapas escolhidos: só os rounds, os scrims e as kills deles', () => {
    const dois = soDosMapas(dados, (m) => m === 'Labs' || m === 'Lair');
    expect(mapasDosDados(dois)).toEqual(['Labs', 'Lair']);
    expect(dois.rounds).toEqual(dados.rounds.filter((r) => r.mapa === 'Labs' || r.mapa === 'Lair'));
    expect(dois.eventos.length).toBe(dados.eventos.filter((e) => e.mapa === 'Labs' || e.mapa === 'Lair').length);
    expect(soDosMapas(dados, () => true)).toBe(dados);
    // os marcados no filtro: a grafia não importa, e nenhum marcado não corta nada
    expect(soDosMarcados(dados, ['LABS', 'lair'])).toEqual(dois);
    expect(soDosMarcados(dados, [])).toBe(dados);
  });
});

describe('os mapas que o endereço pede', () => {
  const existem = ['Bank', 'Consulate', 'Labs', 'Lair'];
  const mostra = (caminho: string, busca: string) => [...existem, ''].filter(passaNoCorte(corteDoEndereco(caminho, busca, existem)));

  it('o padrão é o pool; "All maps" mostra tudo; escolhidos um a um, só eles', () => {
    for (const caminho of ['/rounds', '/rounds/table', '/players', '/maps/all', '/maps']) {
      expect(mostra(caminho, ''), caminho).toEqual(['Bank', 'Labs', 'Lair', '']);
      expect(mostra(caminho, '?fora=1'), caminho).toEqual(['Bank', 'Consulate', 'Labs', 'Lair', '']);
    }
    expect(mostra('/rounds', '?mapa=Labs,lair')).toEqual(['Labs', 'Lair']);
    expect(mostra('/rounds', '?mapa=Consulate')).toEqual(['Consulate']);
    expect(mostra('/rounds', '?mapa=Bank&fora=1')).toEqual(['Bank']);
  });

  it('a Home não tem filtro: é sempre o pool, com o que for no endereço', () => {
    for (const busca of ['', '?fora=1', '?mapa=Consulate', '?mapa=Labs']) expect(mostra('/', busca), busca).toEqual(['Bank', 'Labs', 'Lair', '']);
  });

  it('em Maps os mapas do endereço são os marcados: os outros continuam na lista, e um link para o de fora abre', () => {
    expect(mostra('/maps', '?mapa=Labs')).toEqual(['Bank', 'Labs', 'Lair', '']);
    expect(mostra('/maps/', '?mapa=consulate')).toEqual(['Bank', 'Consulate', 'Labs', 'Lair', '']);
    expect(mostra('/maps/all', '?mapa=Labs,consulate')).toEqual(['Bank', 'Consulate', 'Labs', 'Lair', '']);
  });

  it('em Players também: o Rating por mapa mostra os outros mapas, apagados', () => {
    expect(mostra('/players', '?mapa=Labs')).toEqual(['Bank', 'Labs', 'Lair', '']);
    expect(mostra('/players', '?mapa=consulate')).toEqual(['Bank', 'Consulate', 'Labs', 'Lair', '']);
  });

  it('mapa que não existe nos dados não conta', () => {
    expect(mostra('/rounds', '?mapa=Oregon')).toEqual(['Bank', 'Labs', 'Lair', '']);
    expect(mostra('/rounds', '?mapa=Oregon,Labs')).toEqual(['Labs']);
  });

  it('"All maps" não corta nada, nem a kill com o nome do mapa escrito errado', () => {
    const errada = { ...dados, eventos: [{ ...dados.eventos[0]!, mapa: 'Bnak', round: null }, ...dados.eventos] };
    expect(soDosMapas(errada, passaNoCorte(corteDoEndereco('/rounds/table', '?fora=1', mapasDosDados(errada))))).toBe(errada);
  });

  it('a busca de VODs recebe todos: quem escolhe os mapas é a coluna Map, e não os filtros das outras telas', () => {
    for (const busca of ['', '?fora=1', '?mapa=Bank']) expect(mostra('/vods', busca), busca).toEqual(['Bank', 'Consulate', 'Labs', 'Lair', '']);
  });

  it('o round aberto abre em qualquer mapa', () => {
    expect(mostra('/rounds/round', '?rm=Consulate&mapa=Labs')).toEqual(['Bank', 'Consulate', 'Labs', 'Lair', '']);
  });

  it('mudar os mapas tira o bomb e o scrim, e guarda o resto', () => {
    expect(mapasPedidos('?mapa=Labs, lair,,Labs')).toEqual(['labs', 'lair']);
    expect(comMapas('?mapa=Bank&bomb=x&sd=2031-01-05&sc=A&lado=atk&tiers=1', ['Labs', 'Lair'], false)).toBe('?mapa=Labs%2CLair&lado=atk&tiers=1');
    expect(comMapas('?mapa=Bank&lado=atk', [], true)).toBe('?lado=atk&fora=1');
    expect(comMapas('?lado=atk&fora=1', [], false)).toBe('?lado=atk');
    expect(comMapas('?mapa=Bank&sd=2026-01-01&strat=x&bomb=y', ['Labs'], false)).toBe('?mapa=Labs');
    expect(semFiltros('?mapa=Labs&bomb=x&tiers=1&fora=1&lado=atk')).toBe('?lado=atk');
    // com um mapa por vez, o aberto continua
    expect(semFiltros('?mapa=Labs&tiers=1&p=30', ['Labs'])).toBe('?mapa=Labs');
  });
});
