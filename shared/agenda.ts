/**
 * A agenda do time: o nome, o começo e o fim de cada evento, e mais nada. O script da planilha (google/site.gs) lê a agenda do Google na
 * conta do dono e manda; o site só mostra. Aqui está o que o servidor e as telas combinam; as rotas estão no CONTRATO.md.
 */

export interface EventoComHora {
  /** Como está na agenda; '' = sem nome. */
  titulo: string;
  /** Milissegundos desde 1970: cada pessoa vê a hora no relógio dela. */
  inicio: number;
  fim: number;
}

/** O dia é o do calendário ("2026-12-31"), o mesmo em qualquer lugar do mundo. */
export interface EventoDeDiaInteiro {
  titulo: string;
  de: string;
  /** O último dia, incluído (o Google dá o dia seguinte; o script já desconta). */
  ate: string;
}

export type EventoDaAgenda = EventoComHora | EventoDeDiaInteiro;

export const ehDeDiaInteiro = (e: EventoDaAgenda): e is EventoDeDiaInteiro => 'de' in e;

export interface RespostaDaAgenda {
  /** null = a planilha nunca mandou a agenda. */
  agenda: {
    eventos: EventoDaAgenda[];
    /** O primeiro e o último dia que o script leu ("2026-12-31"): fora deles não dá para dizer que não há nada marcado. */
    de: string;
    ate: string;
    /** A última vez que ela chegou, com ou sem mudança. */
    recebidaEm: number;
  } | null;
}

export const FORMATO_DA_AGENDA = 1;
/** O que o script manda. */
export interface EnvioDaAgenda {
  formato: typeof FORMATO_DA_AGENDA;
  de: string;
  ate: string;
  eventos: EventoDaAgenda[];
}
export interface RespostaDoEnvioDaAgenda {
  situacao: 'gravada' | 'sem_mudanca';
  eventos: number;
}

export const MAXIMO_DE_EVENTOS = 300;
export const MAXIMO_DO_TITULO = 120;

/**
 * Os eventos de um dia ("2026-12-31") para quem olha, no fuso do aparelho: os de dia inteiro primeiro, depois pela hora de começar e de
 * acabar. O que atravessa a meia-noite está nos dois dias; o que acaba à meia-noite em ponto não está no seguinte.
 */
export function eventosDoDia(eventos: readonly EventoDaAgenda[], dia: string): EventoDaAgenda[] {
  const [ano, mes, d] = dia.split('-').map(Number) as [number, number, number];
  // pelo calendário, e não somando 24 horas: o dia em que o relógio muda tem 23 ou 25
  const comeco = new Date(ano, mes - 1, d).getTime();
  const seguinte = new Date(ano, mes - 1, d + 1).getTime();
  const inteiros = eventos.filter(ehDeDiaInteiro).filter((e) => e.de <= dia && dia <= e.ate);
  const comHora = eventos
    .filter((e): e is EventoComHora => !ehDeDiaInteiro(e))
    .filter((e) => e.inicio < seguinte && (e.fim > comeco || (e.fim === e.inicio && e.inicio === comeco)));
  const texto = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  return [
    ...inteiros.sort((a, b) => texto(a.de, b.de) || texto(a.ate, b.ate)),
    ...comHora.sort((a, b) => a.inicio - b.inicio || a.fim - b.fim),
  ];
}
