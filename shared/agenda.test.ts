import { afterAll, describe, expect, it } from 'vitest';
import { type EventoDaAgenda, eventosDoDia } from './agenda';

const FUSO_DOS_TESTES = process.env.TZ;
/** O mesmo teste no aparelho de quem está em cada lugar. */
const FUSOS = ['America/Sao_Paulo', 'America/New_York', 'America/Los_Angeles', 'Europe/Lisbon', 'Asia/Tokyo', 'Pacific/Kiritimati'];
const em = (fuso: string, fazer: () => void): void => {
  process.env.TZ = fuso;
  // sem isto, um dia em que o fuso não trocasse de verdade faria tudo passar à toa
  expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(fuso);
  fazer();
};
afterAll(() => {
  process.env.TZ = FUSO_DOS_TESTES;
});

const hora = (titulo: string, inicio: string | number, fim: string | number): EventoDaAgenda => ({ titulo, inicio: new Date(inicio).getTime(), fim: new Date(fim).getTime() });
const inteiro = (titulo: string, de: string, ate = de): EventoDaAgenda => ({ titulo, de, ate });
const nomes = (eventos: EventoDaAgenda[], dia: string): string[] => eventosDoDia(eventos, dia).map((e) => e.titulo);

describe('os eventos de um dia', () => {
  it('dia inteiro primeiro, depois pela hora de começar e de acabar', () => {
    const lista = [
      hora('reunião', '2031-03-04T20:30:00', '2031-03-04T21:00:00'),
      hora('scrim longo', '2031-03-04T14:00:00', '2031-03-04T17:00:00'),
      hora('scrim curto', '2031-03-04T14:00:00', '2031-03-04T15:00:00'),
      inteiro('mídia', '2031-03-04'),
      inteiro('viagem', '2031-03-02', '2031-03-05'),
      hora('de ontem', '2031-03-03T14:00:00', '2031-03-03T15:00:00'),
    ];
    const antes = structuredClone(lista);
    expect(nomes(lista, '2031-03-04')).toEqual(['viagem', 'mídia', 'scrim curto', 'scrim longo', 'reunião']);
    expect(lista).toEqual(antes); // a lista de quem chamou fica como estava
    expect(eventosDoDia(lista, '2031-03-06')).toEqual([]);
    expect(eventosDoDia([], '2031-03-04')).toEqual([]);
  });

  it.each(FUSOS)('a meia-noite é a de quem olha: %s', (fuso) => {
    em(fuso, () => {
      const lista = [
        hora('atravessa', '2031-03-04T22:00:00', '2031-03-05T01:00:00'),
        hora('acaba à meia-noite', '2031-03-04T23:00:00', '2031-03-05T00:00:00'),
        hora('sem duração', '2031-03-04T18:00:00', '2031-03-04T18:00:00'),
        hora('à meia-noite, sem duração', '2031-03-05T00:00:00', '2031-03-05T00:00:00'),
        hora('dois dias inteiros e um pedaço', '2031-03-03T12:00:00', '2031-03-06T12:00:00'),
        inteiro('dia inteiro', '2031-03-05'),
      ];
      expect(nomes(lista, '2031-03-04')).toEqual(['dois dias inteiros e um pedaço', 'sem duração', 'atravessa', 'acaba à meia-noite']);
      expect(nomes(lista, '2031-03-05')).toEqual(['dia inteiro', 'dois dias inteiros e um pedaço', 'atravessa', 'à meia-noite, sem duração']);
      expect(nomes(lista, '2031-03-06')).toEqual(['dois dias inteiros e um pedaço']);
      expect(nomes(lista, '2031-03-07')).toEqual([]);
    });
  });

  it('o mesmo evento cai no dia certo de cada lugar; o de dia inteiro, no mesmo dia em todos', () => {
    // 22:00 de 4 de março em São Paulo
    const lista = [hora('scrim', '2031-03-05T01:00:00Z', '2031-03-05T02:00:00Z'), inteiro('mídia', '2031-03-04')];
    for (const [fuso, dia] of [['America/Sao_Paulo', '2031-03-04'], ['America/Los_Angeles', '2031-03-04'], ['Europe/Lisbon', '2031-03-05'], ['Asia/Tokyo', '2031-03-05']] as const) {
      em(fuso, () => {
        expect([fuso, ...['2031-03-04', '2031-03-05'].filter((d) => nomes(lista, d).includes('scrim'))]).toEqual([fuso, dia]);
        expect([fuso, nomes(lista, '2031-03-04').includes('mídia'), nomes(lista, '2031-03-05').includes('mídia')]).toEqual([fuso, true, false]);
      });
    }
  });

  it('no dia em que o relógio muda (23 ou 25 horas) nada sobra nem falta', () => {
    const ultimaMeiaHora = (dia: string, seguinte: string) => {
      const meiaNoite = new Date(`${seguinte}T00:00:00`).getTime();
      const lista = [hora('no fim do dia', meiaNoite - 30 * 60_000, meiaNoite), hora('no começo do outro', meiaNoite, meiaNoite + 30 * 60_000)];
      expect(nomes(lista, dia)).toEqual(['no fim do dia']);
      expect(nomes(lista, seguinte)).toEqual(['no começo do outro']);
    };
    em('America/New_York', () => {
      ultimaMeiaHora('2031-03-09', '2031-03-10'); // 23 horas
      ultimaMeiaHora('2031-11-02', '2031-11-03'); // 25 horas
    });
    // em São Paulo a mudança era à meia-noite: 4 de novembro de 2018 começou à 01:00
    em('America/Sao_Paulo', () => {
      ultimaMeiaHora('2018-11-03', '2018-11-04');
      ultimaMeiaHora('2018-11-04', '2018-11-05');
      ultimaMeiaHora('2018-02-17', '2018-02-18');
    });
  });

  it('dia inteiro vale do primeiro ao último dia, incluído, passando de mês e de ano', () => {
    const lista = [inteiro('férias', '2030-12-30', '2031-01-02')];
    const dias = ['2030-12-29', '2030-12-30', '2030-12-31', '2031-01-01', '2031-01-02', '2031-01-03'];
    expect(dias.filter((d) => nomes(lista, d).length)).toEqual(dias.slice(1, -1));
  });
});
