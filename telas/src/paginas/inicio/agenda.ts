/** As contas do quadro da agenda. Nada daqui desenha. */
import { ehDeDiaInteiro, type EventoDaAgenda, type RespostaDaAgenda } from '../../../../shared/agenda';
import { diaEHora } from '../../nucleo/atualizado';

const DIA = 24 * 60 * 60 * 1000;

/** "2031-01-05" e 2 -> "2031-01-07", pelo calendário. */
export const somarDias = (dia: string, n: number): string => new Date(Date.parse(`${dia}T00:00:00Z`) + n * DIA).toISOString().slice(0, 10);

/** 0 = domingo. */
export const diaDaSemana = (dia: string): number => new Date(`${dia}T00:00:00Z`).getUTCDay();

/** Quando começa e acaba, no relógio do aparelho; null = toma o dia inteiro. */
export function horarioNoDia(evento: EventoDaAgenda, dia: string): { inicio: string; fim: string } | null {
  if (ehDeDiaInteiro(evento)) return null;
  const [ano, mes, d] = dia.split('-').map(Number) as [number, number, number];
  if (evento.inicio <= new Date(ano, mes - 1, d).getTime() && evento.fim >= new Date(ano, mes - 1, d + 1).getTime()) return null;
  return { inicio: diaEHora(evento.inicio).hora, fim: diaEHora(evento.fim).hora };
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
