import { describe, expect, it } from 'vitest';
import type { JogadorENumeros } from '../../../shared/painel/src/index.ts';
import { camposDeNumeros } from './camposDeNumeros';
import { ordenarLinhas } from './ordem';

const jogador = (nome: string, opk: number, opd: number, opkConversao: number): JogadorENumeros => ({
  jogador: nome, kills: 0, mortes: 0, opk, opd, umContraX: 0, objetivos: 0, kd: 0, kpr: 0, srv: 0, kost: 0, opkConversao,
});

describe('ordenar pelas contas do OPK', () => {
  it('quem não tem a conta ("-") fica depois de quem tem 0%, e não no meio deles', () => {
    const linhas = [jogador('sem duelo', 0, 0, 0), jogador('zero', 0, 2, 0), jogador('metade', 2, 2, 0), jogador('tudo', 1, 0, 1)];
    const emOrdem = (id: string) => {
      const campo = camposDeNumeros(linhas, 5, 'en').find((c) => c.id === id)!;
      return ordenarLinhas(linhas, campo.valor, 'descending').map((l) => campo.celula(l));
    };
    expect(emOrdem('conv')).toEqual(['100%', '50%', '0%', '-']);
    expect(emOrdem('convRound')).toEqual(['100%', '0%', '-', '-']);
  });
});
