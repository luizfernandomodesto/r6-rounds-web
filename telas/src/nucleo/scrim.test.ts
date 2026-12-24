/** O link de um scrim leva aos rounds daquele scrim, e só deles. */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../ferramentas/inventar';
import { lerPlanilha, roundsDeCadaMapa } from '../../../shared/painel/src/index.ts';
import { enderecoDoScrim, scrimDoEndereco } from './scrim';

const dados = lerPlanilha(inventar({ mapas: 60, semente: 11, estranhezas: true }).tabelas);

describe('abrir um scrim', () => {
  it('o endereço de cada scrim com dia e mapa volta para os rounds dele', () => {
    const porMapa = roundsDeCadaMapa(dados);
    let conferidos = 0;
    dados.mapas.forEach((jogo, i) => {
      const endereco = enderecoDoScrim(dados, '', jogo);
      if (endereco === null) {
        expect(jogo.dia === null || jogo.mapa === '').toBe(true);
        return;
      }
      const escolhido = scrimDoEndereco(dados, endereco.slice(endereco.indexOf('?')))!;
      expect([...escolhido.rounds]).toEqual([...porMapa[i]!]);
      expect(escolhido.adversario).toBe(jogo.adversario);
      conferidos++;
    });
    expect(conferidos).toBeGreaterThan(40);
  });

  it('os filtros comuns vão junto, menos quando esconderiam o scrim', () => {
    const jogo = dados.mapas.find((m) => m.dia !== null && m.mapa && m.tier === 1 && m.adversario)!;
    const filtrosDe = (busca: string) => {
      const p = new URL(enderecoDoScrim(dados, busca, jogo)!, 'http://site').searchParams;
      return [p.get('tiers'), p.get('adv'), p.getAll('nome'), p.get('de'), p.get('mapa')];
    };
    expect(filtrosDe('?tiers=1&vmapa=*')).toEqual(['1', null, [], null, jogo.mapa]);
    expect(filtrosDe(`?adv=1&nome=${encodeURIComponent(jogo.adversario)}`)).toEqual([null, '1', [jogo.adversario], null, jogo.mapa]);
    for (const outro of ['?tiers=2', '?adv=1&nome=Ninguem', '?de=2099-01-01']) expect(filtrosDe(outro), outro).toEqual([null, null, [], null, jogo.mapa]);
  });

  it('sem scrim no endereço, ou com dia mal escrito, não filtra nada', () => {
    expect(scrimDoEndereco(dados, '?mapa=Bank')).toBeNull();
    expect(scrimDoEndereco(dados, '?sd=05/01&mapa=Bank')).toBeNull();
  });

  it('um link velho (scrim que saiu da planilha) não mostra round nenhum', () => {
    expect(scrimDoEndereco(dados, '?sd=1999-01-01&sc=Ninguem&mapa=Bank')!.rounds.size).toBe(0);
  });
});
