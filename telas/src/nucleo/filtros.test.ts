import { describe, expect, it } from 'vitest';
import { comecoDosUltimos, escreverFiltros, lerFiltros, paraAsContas, SEM_FILTRO, semEscolhaDeTime, soComuns, temFiltro } from './filtros';

describe('os filtros comuns no endereço', () => {
  it('sem nada no endereço = sem filtro, e sem filtro não escreve nada', () => {
    expect(lerFiltros('')).toEqual(SEM_FILTRO);
    expect(escreverFiltros(SEM_FILTRO)).toBe('');
    expect(temFiltro(SEM_FILTRO)).toBe(false);
  });

  it('vai e volta sem perder nada', () => {
    const f = { porAdversario: true, adversarios: ['Time Azul & Cia', 'Lobos, FC'], tiers: [true, false, true] as const, inicio: '2031-01-05', fim: '2031-02-01', periodo: '' as const, foraDoPool: true };
    const busca = escreverFiltros(f);
    expect(busca).toBe('?adv=1&nome=Time+Azul+%26+Cia&nome=Lobos%2C+FC&tiers=13&de=2031-01-05&ate=2031-02-01&fora=1');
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

  it('aceita um adversário (os links antigos) ou vários, sem repetir nem vazio', () => {
    expect(lerFiltros('?adv=1&nome=Lobos')).toMatchObject({ porAdversario: true, adversarios: ['Lobos'] });
    expect(lerFiltros('?adv=1&nome=Lobos&nome=&nome=+lobos+&nome=Farol').adversarios).toEqual(['Lobos', 'Farol']);
    expect(soComuns('?mapa=Bank&adv=1&nome=Lobos&nome=Farol')).toBe('?adv=1&nome=Lobos&nome=Farol');
  });

  it('entrega para as contas no formato delas', () => {
    expect(paraAsContas({ ...SEM_FILTRO, tiers: [true, false, true], adversarios: ['X', 'Y'], porAdversario: true })).toEqual({
      inicio: '',
      fim: '',
      porAdversario: true,
      adversarios: ['X', 'Y'],
      tiers: { 1: true, 2: false, 3: true },
    });
  });

  it('a lista de mapas só mostra tudo quando não há escolha de tier nem de adversário', () => {
    expect(semEscolhaDeTime(SEM_FILTRO)).toBe(true);
    expect(semEscolhaDeTime({ ...SEM_FILTRO, inicio: '2031-01-05' })).toBe(true);
    expect(semEscolhaDeTime({ ...SEM_FILTRO, tiers: [true, true, false] })).toBe(false);
    expect(semEscolhaDeTime({ ...SEM_FILTRO, porAdversario: true })).toBe(false);
  });

  it('os últimos 7 ou 30 dias ficam no endereço como p e ganham de/até calculados na hora', () => {
    const f = lerFiltros('?p=30&de=2031-01-01&ate=2031-01-02');
    expect(f).toEqual({ ...SEM_FILTRO, periodo: '30' });
    expect(escreverFiltros(f)).toBe('?p=30');
    expect(paraAsContas(f, new Date(2031, 2, 1))).toMatchObject({ inicio: '2031-01-31', fim: '' });
    expect(comecoDosUltimos(7, new Date(2031, 0, 3))).toBe('2030-12-28');
    expect(lerFiltros('?p=90').periodo).toBe('');
  });
});
