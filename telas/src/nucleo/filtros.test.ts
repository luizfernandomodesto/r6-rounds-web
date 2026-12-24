import { describe, expect, it } from 'vitest';
import { escreverFiltros, lerFiltros, paraAsContas, SEM_FILTRO, semEscolhaDeTime, soComuns, temFiltro } from './filtros';

describe('os filtros comuns no endereço', () => {
  it('sem nada no endereço = sem filtro, e sem filtro não escreve nada', () => {
    expect(lerFiltros('')).toEqual(SEM_FILTRO);
    expect(escreverFiltros(SEM_FILTRO)).toBe('');
    expect(temFiltro(SEM_FILTRO)).toBe(false);
  });

  it('vai e volta sem perder nada', () => {
    const f = { porAdversario: true, adversario: 'Time Azul & Cia', tiers: [true, false, true] as const, inicio: '2031-01-05', fim: '2031-02-01' };
    const busca = escreverFiltros(f);
    expect(busca).toBe('?adv=1&nome=Time+Azul+%26+Cia&tiers=13&de=2031-01-05&ate=2031-02-01');
    expect(lerFiltros(busca)).toEqual(f);
    expect(temFiltro(f)).toBe(true);
  });

  it('os três tiers desligados são diferentes de "sem filtro"', () => {
    const f = { ...SEM_FILTRO, tiers: [false, false, false] as const };
    expect(escreverFiltros(f)).toBe('?tiers=0');
    expect(lerFiltros('?tiers=0').tiers).toEqual([false, false, false]);
  });

  it('data que não existe ou mal escrita é ignorada', () => {
    expect(lerFiltros('?de=2031-02-30&ate=ontem')).toEqual(SEM_FILTRO);
    expect(lerFiltros('?de=2031-02-28').inicio).toBe('2031-02-28');
  });

  it('não mexe nos filtros próprios da página, e só os comuns passam de aba em aba', () => {
    const busca = escreverFiltros({ ...SEM_FILTRO, inicio: '2031-01-05' }, '?mapa=Bank&de=2030-01-01');
    expect(busca).toBe('?mapa=Bank&de=2031-01-05');
    expect(soComuns(busca)).toBe('?de=2031-01-05');
    expect(soComuns('?mapa=Bank')).toBe('');
  });

  it('entrega para as contas no formato delas', () => {
    expect(paraAsContas({ ...SEM_FILTRO, tiers: [true, false, true], adversario: 'X', porAdversario: true })).toEqual({
      inicio: '',
      fim: '',
      porAdversario: true,
      adversario: 'X',
      tiers: { 1: true, 2: false, 3: true },
    });
  });

  it('a lista de mapas só mostra tudo quando não há escolha de tier nem de adversário', () => {
    expect(semEscolhaDeTime(SEM_FILTRO)).toBe(true);
    expect(semEscolhaDeTime({ ...SEM_FILTRO, inicio: '2031-01-05' })).toBe(true);
    expect(semEscolhaDeTime({ ...SEM_FILTRO, tiers: [true, true, false] })).toBe(false);
    expect(semEscolhaDeTime({ ...SEM_FILTRO, porAdversario: true })).toBe(false);
  });
});
