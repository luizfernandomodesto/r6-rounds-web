import type { EnvioDaAgenda } from '../shared/agenda.ts';

const DIA = 24 * 60 * 60 * 1000;

/**
 * Uma agenda inventada, como o script da planilha mandaria: hoje um evento de dia inteiro e três com hora, amanhã dois, e o dia
 * seguinte vazio. As horas são de Brasília, o fuso das fotos e dos testes do navegador.
 */
export function inventarAgenda(agora = Date.now()): EnvioDaAgenda {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
  const dia = (n: number): string => new Date(Date.parse(hoje) + n * DIA).toISOString().slice(0, 10);
  const comHora = (titulo: string, n: number, inicio: string, fim: string) => ({
    titulo,
    inicio: Date.parse(`${dia(n)}T${inicio}:00-03:00`),
    fim: Date.parse(`${dia(n)}T${fim}:00-03:00`),
  });
  return {
    formato: 1,
    de: dia(-1),
    ate: dia(15),
    eventos: [
      { titulo: 'Media Day', de: hoje, ate: hoje },
      comHora('Scrim vs Polvo Gaming', 0, '14:00', '17:00'),
      comHora('VOD Review', 0, '18:00', '19:00'),
      comHora('Team Meeting', 0, '20:30', '21:00'),
      comHora('Aim Training', 1, '13:00', '14:00'),
      comHora('Scrim vs Capivaras', 1, '15:00', '18:00'),
    ],
  };
}
