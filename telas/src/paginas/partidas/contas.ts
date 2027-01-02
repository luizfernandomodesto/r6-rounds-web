/** O que a tela das partidas oficiais mostra, com a busca e os filtros. */
import type { LigaDoCampeonato, ResumoDaPartida } from '../../../../shared/partidas.ts';

export const TODOS = '';
export interface Escolhas {
  /** Nome de time, de campeonato ou de liga. */
  texto: string;
  /** Quantos dias para trás; TODOS = todas as datas. */
  periodo: string;
  campeonato: string;
  time: string;
}

const simples = (x: string): string => x.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

/** O dia de tantos dias atrás no calendário de quem olha: com 7, hoje e os 6 de antes. */
function primeiroDia(dias: number, hoje: Date): string {
  const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - dias + 1);
  return [dia.getFullYear(), dia.getMonth() + 1, dia.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

/** Todas as palavras da busca têm que estar nos times, no campeonato, na fase ou na liga. */
export function escolher(partidas: readonly ResumoDaPartida[], ligas: readonly LigaDoCampeonato[], { texto, periodo, campeonato, time }: Escolhas, hoje = new Date()): ResumoDaPartida[] {
  const palavras = simples(texto).split(/\s+/).filter(Boolean);
  const ligaDe = new Map(ligas.map((l) => [l.campeonato, l.liga]));
  const desde = periodo === TODOS ? '' : primeiroDia(Number(periodo), hoje);
  return partidas.filter((p) => {
    if (p.dia < desde || (campeonato !== TODOS && p.campeonato !== campeonato) || (time !== TODOS && p.time1 !== time && p.time2 !== time)) return false;
    if (palavras.length === 0) return true;
    const onde = simples([p.time1, p.time2, p.campeonato, p.fase, ligaDe.get(p.campeonato)].join(' '));
    return palavras.every((w) => onde.includes(w));
  });
}
