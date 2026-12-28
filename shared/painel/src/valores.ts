/** Leitura de uma célula: texto, número, dia, relógio, caixinha. Nada aqui dá erro: o que não dá para ler vira null. */
import type { Celula, Dia, EntradaDeDia, Placar, Situacao, Tier } from './tipos.ts';

const MS_POR_DIA = 86_400_000;
const EPOCA = Date.UTC(1899, 11, 30);

/** O texto da célula, sem mexer em nada. */
export function texto(c: Celula): string {
  if (c === null || c === undefined) return '';
  if (typeof c === 'string') return c;
  if (typeof c === 'boolean') return c ? 'TRUE' : 'FALSE';
  return Number.isFinite(c) ? String(c) : '';
}

/** TRIM(CLEAN(x)) da planilha: tira os caracteres invisíveis e os espaços sobrando. */
export function limpo(c: Celula): string {
  const t = texto(c);
  // Caminho rápido: quase toda célula já está limpa.
  if (!/[\u0000-\u001f\u007f\u00a0]|^ | $| {2}/.test(t)) return t;
  return t
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[ \u00a0]+/g, ' ')
    .trim();
}

export function semAcento(t: string): string {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Título sem espaços, quebras de linha, acentos e maiúsculas: "OPK OR \nOPD" -> "opkoropd". */
export function tituloNormal(c: Celula): string {
  return semAcento(texto(c)).replace(/[\s\u00a0]+/g, '').toLowerCase();
}

/** A comparação "=" da planilha entre textos: não olha maiúsculas. */
export function igual(a: string, b: string): boolean {
  return a === b || a.toLowerCase() === b.toLowerCase();
}

/** Número da célula (aceita texto "3" e caixinha); null se não for número. */
export function numero(c: Celula): number | null {
  if (typeof c === 'number') return Number.isFinite(c) ? c : null;
  if (typeof c === 'boolean') return c ? 1 : 0;
  const t = limpo(c);
  if (t === '' || !/^[+-]?(\d+([.,]\d+)?|[.,]\d+)$/.test(t)) return null;
  return Number(t.replace(',', '.'));
}

/** Caixinha: TRUE vale 1; FALSE, vazio e qualquer outro texto valem 0 (como na planilha). */
export function caixinha(c: Celula): number {
  if (typeof c === 'boolean') return c ? 1 : 0;
  if (typeof c === 'number') return Number.isFinite(c) ? c : 0;
  if (!c) return 0;
  const t = c.trim().toUpperCase();
  return t === 'TRUE' || t === 'VERDADEIRO' ? 1 : (numero(t) ?? 0);
}

export function tier(c: Celula): Tier | null {
  const n = numero(c);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

export function situacao(mapa: string): Situacao {
  const t = mapa.trim().toLowerCase();
  if (t === 'not in the vod') return 'fora-do-vod';
  if (t === 'not played') return 'nao-jogado';
  return 'normal';
}

export function diaDe(ano: number, mes: number, diaDoMes: number): Dia | null {
  const ms = Date.UTC(ano, mes - 1, diaDoMes);
  const d = new Date(ms);
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== diaDoMes) return null;
  return Math.round((ms - EPOCA) / MS_POR_DIA);
}

/** Lê um dia: serial, "12/01/26", "12/01/2026", "2026-12-01" ou a data completa que o Google Script manda. */
export function lerDia(c: EntradaDeDia | Celula): Dia | null {
  if (typeof c === 'number') return Number.isFinite(c) && c >= 1 ? Math.floor(c) : null;
  if (typeof c !== 'string') return null;
  const t = c.trim();
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec(t);
  if (m) {
    const ano = Number(m[3]);
    return diaDe(ano < 100 ? 2000 + ano : ano, Number(m[1]), Number(m[2]));
  }
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (m) return diaDe(Number(m[1]), Number(m[2]), Number(m[3]));
  if (/^\d{4}-\d{2}-\d{2}T/.test(t)) {
    // Meia-noite no fuso da planilha, escrita em UTC: arredondar para o dia mais perto acerta em qualquer fuso.
    const ms = Date.parse(t);
    return Number.isNaN(ms) ? null : Math.floor((ms - EPOCA) / MS_POR_DIA + 0.5);
  }
  return null;
}

const dois = (n: number): string => String(n).padStart(2, '0');

/** "12/01/26", como na planilha, nas duas línguas. */
export function formatarDia(dia: Dia | null): string {
  if (dia === null) return '';
  const d = new Date(EPOCA + dia * MS_POR_DIA);
  return `${dois(d.getUTCMonth() + 1)}/${dois(d.getUTCDate())}/${dois(d.getUTCFullYear() % 100)}`;
}

/** "2026-12-01", para o campo de data da tela. */
export function diaISO(dia: Dia | null): string {
  return dia === null ? '' : new Date(EPOCA + dia * MS_POR_DIA).toISOString().slice(0, 10);
}

/** A segunda-feira da semana do dia. */
export function segundaDaSemana(dia: Dia): Dia {
  return comecoDoBloco(dia, 7);
}

/** O primeiro dia do bloco de `dias` em que este dia cai; em blocos de 7, 14, 28... é sempre uma segunda-feira. */
export function comecoDoBloco(dia: Dia, dias: number): Dia {
  // O dia serial 2 (01/01/1900) foi uma segunda-feira.
  return dia - ((((dia - 2) % dias) + dias) % dias);
}

/**
 * Relógio do round em segundos. A aba guarda minuto:segundo como hora:minuto:
 * o texto "2:20" ou o número 0,09722 (2h20) querem dizer 140 segundos.
 */
export function lerRelogio(c: Celula): number | null {
  if (typeof c === 'number') return Number.isFinite(c) && c >= 0 && c < 1 ? Math.round(c * 1440) : null;
  if (typeof c !== 'string') return null;
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)?$/i.exec(c.trim());
  if (!m) return null;
  let a = Number(m[1]);
  const b = Number(m[2]);
  const s = m[3] === undefined ? 0 : Number(m[3]);
  if (b > 59 || s > 59) return null;
  if (m[4]) a = (a % 12) + (m[4].toLowerCase() === 'pm' ? 12 : 0);
  // Três partes com segundos: é uma duração h:mm:ss de verdade ("0:02:20").
  return s > 0 ? a * 3600 + b * 60 + s : a * 60 + b;
}

/** "2:20" a partir de 140. */
export function formatarRelogio(segundos: number | null): string {
  if (segundos === null) return '';
  const s = Math.round(segundos);
  return `${Math.floor(s / 60)}:${dois(s % 60)}`;
}

/** "4x2" -> {nos: 4, eles: 2}. Igual à fórmula da planilha: só vale o "x" minúsculo. */
export function lerPlacar(c: Celula): Placar | null {
  const t = texto(c);
  const i = t.indexOf('x');
  if (i < 0) return null;
  const nos = numero(t.slice(0, i));
  const eles = numero(t.slice(i + 1));
  return nos === null || eles === null ? null : { nos, eles };
}

/** Arredonda como a planilha mostra (0,125 com 2 casas = 0,13), sem os restos do ponto flutuante. */
export function arredondar(x: number, casas: number): number {
  const f = 10 ** casas;
  const n = Number((Math.abs(x) * f).toPrecision(15));
  return (Math.sign(x) * Math.round(n)) / f;
}

/** "66.67%" */
export function formatarPct(x: number, casas = 1): string {
  return `${arredondar(x * 100, casas).toFixed(casas)}%`;
}

/** "1.25" */
export function formatarNumero(x: number, casas = 2): string {
  return arredondar(x, casas).toFixed(casas);
}

/** "23 / 22 (1.05)", como nas abas Bomb Stats e Individual Stats. */
export function formatarKD(kills: number, mortes: number): string {
  return `${kills} / ${mortes} (${formatarNumero(kd(kills, mortes))})`;
}

/** Kills por morte; sem nenhuma morte, vale o número de kills (como na planilha). */
export function kd(kills: number, mortes: number): number {
  return mortes === 0 ? kills : kills / mortes;
}

/** a / b, ou 0 quando não há com o que dividir. */
export function parte(a: number, b: number): number {
  return b === 0 ? 0 : a / b;
}

/** OPK Conversion, do jogador ou do time: dos primeiros duelos (OPK + OPD), a parte ganha, de 0 a 1. Sem nenhum duelo, null. */
export function conversaoDeOpk({ opk, opd }: { opk: number; opd: number }): number | null {
  return opk + opd === 0 ? null : opk / (opk + opd);
}
