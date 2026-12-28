import { describe, expect, it } from 'vitest';
import {
  arredondar, caixinha, conversaoDeOpk, diaISO, formatarDia, formatarKD, formatarPct, formatarRelogio, lerDia, lerPlacar, lerRelogio, limpo, numero,
  comecoDoBloco, segundaDaSemana, tier, tituloNormal,
} from '../src/valores.ts';

describe('dias', () => {
  it('lê os jeitos que a planilha e a tela usam', () => {
    for (const t of ['12/01/26', '12/01/2026', '2026-12-01', 46357, '2026-12-01T03:00:00.000Z']) expect(lerDia(t)).toBe(46357);
    // Meia-noite no Japão ainda é o dia anterior em UTC.
    expect(lerDia('2026-11-30T15:00:00.000Z')).toBe(46357);
    for (const t of ['', '?', '13/01/26', '02/30/26', null, undefined, 'Not Played']) expect(lerDia(t)).toBeNull();
  });
  it('escreve de volta', () => {
    expect(formatarDia(46357)).toBe('12/01/26');
    expect(diaISO(46357)).toBe('2026-12-01');
    expect(formatarDia(null)).toBe('');
  });
  it('acha a segunda-feira da semana', () => {
    // 12/01/26 é uma terça-feira.
    expect(formatarDia(segundaDaSemana(46357))).toBe('11/30/26');
    expect(segundaDaSemana(46356)).toBe(46356);
    expect(segundaDaSemana(46355)).toBe(46349);
    // em blocos: de 1 dia é o próprio dia; de 28, sempre uma segunda-feira, a mesma nos 28 dias
    expect(comecoDoBloco(46357, 1)).toBe(46357);
    const comeco = comecoDoBloco(46357, 28);
    expect(segundaDaSemana(comeco)).toBe(comeco);
    expect([comecoDoBloco(comeco + 27, 28), comecoDoBloco(comeco + 28, 28)]).toEqual([comeco, comeco + 28]);
  });
});

describe('relógio', () => {
  it('lê minuto:segundo guardado como hora:minuto', () => {
    expect(lerRelogio('2:20')).toBe(140);
    expect(lerRelogio(140 / 1440)).toBe(140);
    expect(lerRelogio('0:07')).toBe(7);
    expect(lerRelogio('2:20:00')).toBe(140);
    expect(lerRelogio('0:02:20')).toBe(140);
    expect(lerRelogio('2:20:00 AM')).toBe(140);
    expect(lerRelogio('12:41 AM')).toBe(41);
    for (const t of ['', '?', '2:75', 'plant', null, true]) expect(lerRelogio(t)).toBeNull();
  });
  it('escreve de volta', () => {
    expect(formatarRelogio(140)).toBe('2:20');
    expect(formatarRelogio(7.4)).toBe('0:07');
    expect(formatarRelogio(null)).toBe('');
  });
});

describe('números, caixinhas e textos', () => {
  it('numero só aceita número inteiro ou com vírgula', () => {
    expect(numero('3')).toBe(3);
    expect(numero(3)).toBe(3);
    for (const t of ['', '?', '1x', 'Not Played', null]) expect(numero(t)).toBeNull();
  });
  it('caixinha: o que não é TRUE vale 0', () => {
    expect([true, 'TRUE', 'verdadeiro', 1].map(caixinha)).toEqual([1, 1, 1, 1]);
    expect([false, 'FALSE', '', '?', null].map(caixinha)).toEqual([0, 0, 0, 0, 0]);
  });
  it('tier', () => {
    expect(['1', 2, '3', '', 'Not Played', 4].map(tier)).toEqual([1, 2, 3, null, null, null]);
  });
  it('limpa espaço, tab e quebra de linha', () => {
    expect(limpo(' Lobos\t')).toBe('Lobos');
    expect(limpo('Plano  A \r')).toBe('Plano A');
    expect(tituloNormal('OPK OR \nOPD')).toBe('opkoropd');
    expect(tituloNormal('Relógio')).toBe('relogio');
  });
  it('placar: só com o x minúsculo, como a fórmula da planilha', () => {
    expect(lerPlacar('4x2')).toEqual({ nos: 4, eles: 2 });
    for (const t of ['', '4X2', '4x', 'x2', '4-2']) expect(lerPlacar(t)).toBeNull();
  });
  it('arredonda como a planilha mostra', () => {
    expect(arredondar(1.005, 2)).toBe(1.01);
    expect(formatarKD(1, 8)).toBe('1 / 8 (0.13)');
    expect(formatarKD(4, 0)).toBe('4 / 0 (4.00)');
    expect(formatarKD(0, 0)).toBe('0 / 0 (0.00)');
    expect(formatarPct(2 / 3, 2)).toBe('66.67%');
    expect(formatarPct(0.0625)).toBe('6.3%');
  });
});

describe('OPK Conversion', () => {
  it('é a parte ganha dos primeiros duelos (OPK + OPD); sem nenhum duelo, não há número', () => {
    expect(conversaoDeOpk({ opk: 6, opd: 4 })).toBe(0.6);
    expect(conversaoDeOpk({ opk: 0, opd: 3 })).toBe(0);
    expect(conversaoDeOpk({ opk: 2, opd: 0 })).toBe(1);
    expect(conversaoDeOpk({ opk: 0, opd: 0 })).toBeNull();
  });
});
