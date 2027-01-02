import type { SituacaoDaPlanilha } from '../../../shared/contrato';
import type { Lingua } from '../textos/tipos';

/** Depois de quanto tempo sem notícia da planilha o site avisa (ela fala a cada 10 minutos). */
export const PARADA_DEPOIS_DE = 60 * 60 * 1000;

/** De quanto em quanto tempo a página pergunta se chegou dado novo (só com a aba à vista). */
export const PERGUNTAR_A_CADA = 2 * 60 * 1000;

export function planilhaParou(conferidaEm: number | null, agora: number): boolean {
  return conferidaEm !== null && agora - conferidaEm > PARADA_DEPOIS_DE;
}

/**
 * O que o administrador precisa saber sobre a planilha, do mais urgente ao menos: ela mandou dados bem menores, que esperam a decisão
 * (na hora); ela parou de falar com o site; ou ela fala, e faz tempo que nada do que ela manda entra
 * (menos quando foi um administrador que não quis: `descartada`). null = tudo certo.
 */
export type AvisoDaPlanilha = { tipo: 'segurada' } | { tipo: 'sem_contato' | 'sem_entrar'; desde: number };

export function avisoDaPlanilha(planilha: SituacaoDaPlanilha | undefined, conferidaEm: number | null, agora: number): AvisoDaPlanilha | null {
  if (planilha?.segurada) return { tipo: 'segurada' };
  const contato = planilha?.contato ?? conferidaEm;
  if (planilhaParou(contato, agora)) return { tipo: 'sem_contato', desde: contato! };
  return !planilha?.descartada && planilhaParou(conferidaEm, agora) ? { tipo: 'sem_entrar', desde: conferidaEm! } : null;
}

const dois = (n: number): string => String(n).padStart(2, '0');

/** "01/05/31" (mês/dia, como a planilha) -> "05/01/31" em português. Só o alto das telas e o aviso de planilha parada usam; no resto a data é a da planilha. */
export const diaNaLingua = (dia: string, lingua: Lingua): string => (lingua === 'pt' ? dia.replace(/^(\d+)\/(\d+)/, '$2/$1') : dia);

/** O dia e a hora de algo que não é da planilha, com o dia na ordem da língua. */
export function diaEHoraNaLingua(quando: number, lingua: Lingua): { dia: string; hora: string } {
  const { dia, hora } = diaEHora(quando);
  return { dia: diaNaLingua(dia, lingua), hora };
}

/** Dia como na planilha (mm/dd/yy) e hora, pelo relógio e pelo fuso do aparelho de quem está olhando. */
export function diaEHora(quando: number): { dia: string; hora: string } {
  const d = new Date(quando);
  return {
    dia: `${dois(d.getMonth() + 1)}/${dois(d.getDate())}/${dois(d.getFullYear() % 100)}`,
    hora: `${dois(d.getHours())}:${dois(d.getMinutes())}`,
  };
}
