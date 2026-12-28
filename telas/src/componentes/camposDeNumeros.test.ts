import { describe, expect, it } from 'vitest';
import type { JogadorENumeros } from '../../../shared/painel/src/index.ts';
import { camposDeNumeros } from './camposDeNumeros';
import { ordenarLinhas } from './ordem';

const jogador = (nome: string, opk: number, opd: number, opkConversao: number): JogadorENumeros => ({
  jogador: nome, kills: 0, mortes: 0, opk, opd, umContraX: 0, objetivos: 0, trocas: 0, mortesSabidas: 0, rating: 0, kd: 0, kpr: 0, srv: 0, kost: 0, opkConversao,
});

describe('ordenar pelas contas do OPK', () => {
  it('quem não tem a conta ("-") fica depois de quem tem 0%, e não no meio deles', () => {
    const linhas = [jogador('sem duelo', 0, 0, 0), jogador('zero', 0, 2, 0), jogador('metade', 2, 2, 0), jogador('tudo', 1, 0, 1)];
    const emOrdem = (id: string) => {
      const campo = camposDeNumeros(linhas, 5, '', 'en').find((c) => c.id === id)!;
      return ordenarLinhas(linhas, campo.valor, 'descending').map((l) => campo.celula(l));
    };
    expect(emOrdem('conv')).toEqual(['100%', '50%', '0%', '-']);
    expect(emOrdem('convRound')).toEqual(['100%', '0%', '-', '-']);
  });

  it('Trade D%: a parte das mortes com resposta; "-" para quem não tem nenhuma, e 0% para quem não teve troca', () => {
    const [semNome, semTroca, comTroca] = [jogador('a', 0, 0, 0), jogador('b', 0, 0, 0), jogador('c', 0, 0, 0)];
    Object.assign(semNome, { mortes: 4 });
    Object.assign(semTroca, { mortes: 4, mortesSabidas: 3 });
    Object.assign(comTroca, { mortes: 4, mortesSabidas: 4, trocas: 2 });
    const trade = (linhas: JogadorENumeros[]) => camposDeNumeros(linhas, 5, '', 'en').find((c) => c.id === 'trade')!;
    const linhas = [semNome, semTroca, comTroca];
    expect(ordenarLinhas(linhas, trade(linhas).valor, 'descending').map((l) => trade(linhas).celula(l))).toEqual(['50%', '0%', '-']);
    expect([trade(linhas).time, trade([semNome]).time]).toEqual(['29%', '-']);
  });

  it('o objetivo é plant no ataque e defuse na defesa; kills e mortes não têm coluna: estão na do K/D', () => {
    const titulos = (lado: '' | 'atk' | 'def') => camposDeNumeros([], 5, lado, 'en').map((c) => c.titulo.en);
    expect((['', 'atk', 'def'] as const).map((lado) => titulos(lado).at(-1))).toEqual(['Objectives', 'Plants', 'Defuses']);
    expect(titulos('')).toContain('K/D');
    for (const nome of ['Kills', 'Deaths']) expect(titulos('')).not.toContain(nome);
  });
});
