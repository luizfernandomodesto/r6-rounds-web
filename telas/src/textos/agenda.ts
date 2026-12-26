import type { Texto } from './tipos';

/** A agenda do time, na Home. */
export const agenda = {
  titulo: { en: 'Schedule', pt: 'Agenda' },
  hoje: { en: 'Today', pt: 'Hoje' },
  amanha: { en: 'Tomorrow', pt: 'Amanhã' },
  ontem: { en: 'Yesterday', pt: 'Ontem' },
  diaAnterior: { en: 'Previous Day', pt: 'Dia Anterior' },
  diaSeguinte: { en: 'Next Day', pt: 'Próximo Dia' },
  voltarAHoje: { en: 'Back To Today', pt: 'Voltar Para Hoje' },
  proximos: { en: 'Next Days', pt: 'Próximos Dias' },
  nada: { en: 'Nothing Scheduled Yet', pt: 'Nada Marcado Ainda' },
  diaTodo: { en: 'All Day', pt: 'O Dia Todo' },
  horario: { en: '{inicio} to {fim}', pt: '{inicio} às {fim}' },
  ate: { en: 'Until {fim}', pt: 'Até {fim}' },
  semNome: { en: 'Busy', pt: 'Ocupado' },
  mais: { en: '{n} More', pt: 'Mais {n}' },
  menos: { en: 'Show Less', pt: 'Mostrar Menos' },
  naoCarregou: { en: 'Schedule failed to load.', pt: 'Falha ao carregar a agenda.' },
  naoLigada: { en: 'Google Calendar Not Connected Yet', pt: 'Google Agenda Ainda Não Ligada' },
  parada: { en: 'No calendar update since {dia} {hora}', pt: 'Agenda sem envio desde {dia} às {hora}' },
} satisfies Record<string, Texto>;

/** Na ordem do calendário: o domingo primeiro. */
export const diasDaSemana: readonly Texto[] = [
  { en: 'Sunday', pt: 'Domingo' },
  { en: 'Monday', pt: 'Segunda' },
  { en: 'Tuesday', pt: 'Terça' },
  { en: 'Wednesday', pt: 'Quarta' },
  { en: 'Thursday', pt: 'Quinta' },
  { en: 'Friday', pt: 'Sexta' },
  { en: 'Saturday', pt: 'Sábado' },
];

/** Na mesma ordem, para o quadradinho da data. */
export const diasCurtos: readonly Texto[] = [
  { en: 'Sun', pt: 'Dom' },
  { en: 'Mon', pt: 'Seg' },
  { en: 'Tue', pt: 'Ter' },
  { en: 'Wed', pt: 'Qua' },
  { en: 'Thu', pt: 'Qui' },
  { en: 'Fri', pt: 'Sex' },
  { en: 'Sat', pt: 'Sáb' },
];
