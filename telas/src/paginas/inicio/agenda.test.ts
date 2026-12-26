import { describe, expect, it } from 'vitest';
import type { EventoDaAgenda, RespostaDaAgenda } from '../../../../shared/agenda';
import { depoisDoDia, diaDaSemana, horarioNoDia, parouDeChegar, situacaoDaAgenda, somarDias } from './agenda';

const em = (dia: number, hora: number, minuto = 0): number => new Date(2031, 0, dia, hora, minuto).getTime();
const evento = (inicio: number, fim: number): EventoDaAgenda => ({ titulo: 'Scrim', inicio, fim });
const agenda = (de: string, ate: string): RespostaDaAgenda => ({ agenda: { eventos: [], de, ate, recebidaEm: 0 } });

describe('os dias', () => {
  it('soma e tira dias pelo calendário, na virada do mês, do ano e no 29 de fevereiro', () => {
    expect([somarDias('2030-12-31', 1), somarDias('2031-01-01', -1), somarDias('2028-02-28', 1), somarDias('2031-03-10', 0)]).toEqual(['2031-01-01', '2030-12-31', '2028-02-29', '2031-03-10']);
  });
  it('o dia da semana começa no domingo', () => expect(['2031-01-05', '2031-01-06', '2031-01-11'].map(diaDaSemana)).toEqual([0, 1, 6]));
});

describe('o que vem depois do dia', () => {
  const marcados: EventoDaAgenda[] = [
    { titulo: 'Bootcamp', de: '2031-01-05', ate: '2031-01-07' },
    { titulo: 'LAN', de: '2031-01-08', ate: '2031-01-09' },
    { ...evento(em(8, 20), em(9, 1)), titulo: 'Scrim' },
    { ...evento(em(6, 14), em(6, 17)), titulo: 'VOD' },
    { ...evento(em(4, 14), em(4, 17)), titulo: 'Ontem' },
    { ...evento(em(12, 14), em(12, 17)), titulo: 'Longe' },
  ];
  const depois = (dia: string, ate: string, maximo = 9) => depoisDoDia(marcados, dia, ate, maximo).map((x) => `${x.dia.slice(8)} ${x.evento.titulo}`);
  it('na ordem dos dias, cada evento uma vez, sem o que já está no próprio dia', () => expect(depois('2031-01-05', '2031-01-20')).toEqual(['06 VOD', '08 LAN', '08 Scrim', '12 Longe']));
  it('vai até o último dia lido e até o máximo pedido', () => {
    expect(depois('2031-01-05', '2031-01-11')).toEqual(['06 VOD', '08 LAN', '08 Scrim']);
    expect(depois('2031-01-05', '2031-01-20', 2)).toEqual(['06 VOD', '08 LAN']);
    expect(depois('2031-01-20', '2031-01-20')).toEqual([]);
  });
});

describe('o horário de um evento', () => {
  it('a hora de começar e a de acabar, no relógio do aparelho', () => expect(horarioNoDia(evento(em(5, 14), em(5, 17, 30)), '2031-01-05')).toEqual({ inicio: '14:00', fim: '17:30' }));
  it('o que atravessa a meia-noite mostra as duas horas no dia em que começa e só o fim no seguinte', () => {
    expect(horarioNoDia(evento(em(5, 22), em(6, 1)), '2031-01-05')).toEqual({ inicio: '22:00', fim: '01:00' });
    expect(horarioNoDia(evento(em(5, 22), em(6, 1)), '2031-01-06')).toEqual({ inicio: null, fim: '01:00' });
  });
  it('de mais de um dia: o fim leva o dia junto, o meio é o dia todo e o último diz até quando', () => {
    const viagem = evento(em(5, 18), em(7, 9));
    expect(['2031-01-05', '2031-01-06', '2031-01-07'].map((dia) => horarioNoDia(viagem, dia))).toEqual([{ inicio: '18:00', fim: '01/07/31 09:00' }, null, { inicio: null, fim: '09:00' }]);
  });
  it('acabar na mesma hora do dia seguinte leva o dia, também na noite de 23 horas do horário de verão', () => {
    const verao = (dia: number, hora: number): number => new Date(2031, 2, dia, hora).getTime();
    expect(horarioNoDia(evento(em(5, 14), em(6, 14)), '2031-01-05')).toEqual({ inicio: '14:00', fim: '01/06/31 14:00' });
    expect(horarioNoDia(evento(verao(8, 14), verao(9, 14)), '2031-03-08')).toEqual({ inicio: '14:00', fim: '03/09/31 14:00' });
    expect(horarioNoDia(evento(verao(8, 14), verao(9, 13)), '2031-03-08')).toEqual({ inicio: '14:00', fim: '13:00' });
  });
  it('de dia inteiro, e o que cobre o dia todo sem ser de dia inteiro, não têm hora', () => {
    expect(horarioNoDia({ titulo: 'Folga', de: '2031-01-05', ate: '2031-01-05' }, '2031-01-05')).toBeNull();
    expect(horarioNoDia(evento(em(4, 20), em(7, 9)), '2031-01-05')).toBeNull();
    expect(horarioNoDia(evento(em(5, 0), em(6, 0)), '2031-01-05')).toBeNull();
  });
});

describe('o que dá para mostrar da agenda', () => {
  const hoje = '2031-01-05';
  it('esperando, com erro, não ligada e certa', () => {
    expect(situacaoDaAgenda(null, false, hoje)).toBe('esperando');
    expect(situacaoDaAgenda(null, true, hoje)).toBe('erro');
    expect(situacaoDaAgenda({ agenda: null }, false, hoje)).toBe('nao_ligada');
    expect(situacaoDaAgenda(agenda('2031-01-04', '2031-01-20'), false, hoje)).toBe('certa');
  });
  it('a que já chegou continua na tela quando um pedido falha', () => expect(situacaoDaAgenda(agenda('2031-01-04', '2031-01-20'), true, hoje)).toBe('certa'));
  it('hoje fora dos dias lidos: não dá para dizer que não há nada marcado', () => {
    expect(situacaoDaAgenda(agenda('2030-12-10', '2031-01-04'), false, hoje)).toBe('parada');
    expect(situacaoDaAgenda(agenda('2030-12-20', hoje), false, hoje)).toBe('certa');
  });
  it('mais de um dia sem chegar: parou', () => {
    const DIA = 24 * 60 * 60 * 1000;
    expect([parouDeChegar(0, DIA), parouDeChegar(0, DIA + 1)]).toEqual([false, true]);
  });
});
