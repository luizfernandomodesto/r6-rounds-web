/** As contas do quadro da agenda. Nada daqui desenha. */
import { ehDeDiaInteiro, type EventoDaAgenda, eventosDoDia, type RespostaDaAgenda } from '../../../../shared/agenda';
import { diaEHora } from '../../nucleo/atualizado';

const DIA = 24 * 60 * 60 * 1000;

/** "2031-01-05" e 2 -> "2031-01-07", pelo calendário. */
export const somarDias = (dia: string, n: number): string => new Date(Date.parse(`${dia}T00:00:00Z`) + n * DIA).toISOString().slice(0, 10);

/** 0 = domingo. */
export const diaDaSemana = (dia: string): number => new Date(`${dia}T00:00:00Z`).getUTCDay();

/**
 * Quando começa e acaba, no relógio do aparelho; null = toma o dia inteiro; `inicio` null = começou num dia antes deste. O fim leva o
 * dia junto quando dura 24 horas ou mais: só a hora pareceria do mesmo dia.
 */
export function horarioNoDia(evento: EventoDaAgenda, dia: string): { inicio: string | null; fim: string } | null {
  if (ehDeDiaInteiro(evento)) return null;
  const [ano, mes, d] = dia.split('-').map(Number) as [number, number, number];
  const antes = evento.inicio < new Date(ano, mes - 1, d).getTime();
  const acabaDepois = evento.fim >= new Date(ano, mes - 1, d + 1).getTime();
  if (acabaDepois && evento.inicio <= new Date(ano, mes - 1, d).getTime()) return null;
  const fim = diaEHora(evento.fim);
  if (antes) return { inicio: null, fim: fim.hora };
  // no dia seguinte já passou da mesma hora: só a hora não diria em que dia acaba. Pelo relógio, por causa do horário de verão
  const mesmaHora = new Date(evento.inicio);
  mesmaHora.setDate(mesmaHora.getDate() + 1);
  return { inicio: diaEHora(evento.inicio).hora, fim: evento.fim >= mesmaHora.getTime() ? `${fim.dia} ${fim.hora}` : fim.hora };
}

/**
 * Os próximos eventos depois de um dia, até o último dia lido. O de vários dias aparece uma vez, no primeiro em que está; o que já
 * está no próprio dia não se repete.
 */
export function depoisDoDia(eventos: readonly EventoDaAgenda[], dia: string, ate: string, maximo: number): { dia: string; evento: EventoDaAgenda }[] {
  const vistos = new Set(eventosDoDia(eventos, dia));
  const lista: { dia: string; evento: EventoDaAgenda }[] = [];
  for (let d = somarDias(dia, 1); d <= ate && lista.length < maximo; d = somarDias(d, 1)) {
    for (const evento of eventosDoDia(eventos, d)) {
      if (vistos.has(evento)) continue;
      vistos.add(evento);
      lista.push({ dia: d, evento });
    }
  }
  return lista.slice(0, maximo);
}

export type Situacao = 'esperando' | 'erro' | 'nao_ligada' | 'parada' | 'certa';

/**
 * O que dá para mostrar. "parada": hoje ficou fora dos dias que o script leu (ele parou faz tempo), e dizer que não há nada marcado
 * seria mentira.
 */
export function situacaoDaAgenda(resposta: RespostaDaAgenda | null, deuErro: boolean, hoje: string): Situacao {
  if (resposta === null) return deuErro ? 'erro' : 'esperando';
  if (resposta.agenda === null) return 'nao_ligada';
  return hoje < resposta.agenda.de || hoje > resposta.agenda.ate ? 'parada' : 'certa';
}

/** O script manda de novo a cada 6 horas, mesmo sem mudança: passou de um dia, parou de chegar. */
export const parouDeChegar = (recebidaEm: number, agora: number): boolean => agora - recebidaEm > DIA;
