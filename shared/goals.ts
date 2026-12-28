/**
 * Goals: o que se pede ao time ou a um jogador. Não vem da planilha: é escrito no site, por qualquer conta que veja a tela.
 * Aqui está o que o servidor e as telas combinam; as rotas estão explicadas no CONTRATO.md.
 */
import type { Papel } from './contrato';

export const LADOS_DO_GOAL = ['ambos', 'atk', 'def'] as const;
export type LadoDoGoal = (typeof LADOS_DO_GOAL)[number];

export const PROGRESSOS = ['novo', 'andando', 'feito'] as const;
export type Progresso = (typeof PROGRESSOS)[number];

export const TIPOS_DE_ANEXO = ['imagem', 'video', 'pdf'] as const;
export type TipoDeAnexo = (typeof TIPOS_DE_ANEXO)[number];

export interface Anexo {
  id: string;
  /** Quem diz o tipo é o servidor, pelos primeiros bytes do arquivo. */
  tipo: TipoDeAnexo;
  nome: string;
  tamanho: number;
}

export interface Goal {
  id: string;
  /** O jogador, pelo nome do título das colunas da planilha; null = o time todo. */
  jogador: string | null;
  /** Só Staff, administradores, o próprio jogador e quem criou veem. O do time nunca é privado. */
  privado: boolean;
  lado: LadoDoGoal;
  texto: string;
  /** O último dia para cumprir, "2026-12-31"; null = sem prazo. */
  prazo: string | null;
  progresso: Progresso;
  anexo: Anexo | null;
  criadoEm: number;
  /** O nome de quem criou, na época. */
  criadoPor: string;
  /** Quem criou, quando é um Player: vê o privado mesmo que ele seja para outro. O jogador da conta ou, sem jogador, o nome dela. null = Staff, administrador ou conta que já não entra. */
  criadorPlayer: string | null;
  /** Quando ficou "feito"; null = ainda não. */
  feitoEm: number | null;
  /** A conta que recebeu este goal pode mudar, apagar e trocar o progresso dele: Staff, administradores e quem criou. */
  mexe: boolean;
}

export interface RespostaGoals {
  /** Só os que esta conta pode ver, do mais novo para o mais velho. */
  goals: Goal[];
}

export interface RespostaDoGoal {
  goal: Goal;
}

export interface RespostaDoAnexo {
  /** Para mandar os pedaços e, com todos lá, pôr no goal. */
  id: string;
  /** O tamanho de cada pedaço, em bytes (o último pode ser menor). */
  pedaco: number;
}

/** Duas linhas de texto, com folga. */
export const MAXIMO_DO_GOAL = 240;
export const MAXIMO_DO_NOME_DO_ANEXO = 120;

const MB = 1024 * 1024;
/** O maior arquivo de cada tipo. A tela diminui a imagem antes de mandar. */
export const MAXIMO_DO_ANEXO: Readonly<Record<TipoDeAnexo, number>> = { imagem: 15 * MB, video: 200 * MB, pdf: 25 * MB };

/** Staff e administradores: veem os goals privados e mexem nos de todos. */
export const daComissao = (papel: Papel): boolean => papel === 'admin' || papel === 'staff';

/**
 * O mesmo jogador, mesmo que o título da coluna mude de "Trovao" para "TROVAO" na planilha. O goal e a conta guardam o nome do dia em
 * que foram ligados: o servidor e as telas comparam por aqui.
 */
export const mesmoJogador = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** "2026-12-31" que existe no calendário. */
export function ehDia(texto: string): boolean {
  if (!/^20\d\d-\d\d-\d\d$/.test(texto)) return false;
  const dia = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(dia.getTime()) && dia.toISOString().startsWith(texto);
}

/**
 * As marcas de vídeo do mp4 e do mov (as dos celulares, das câmeras e dos programas de gravar). A mesma caixa guarda também som (M4A) e
 * foto (HEIC, AVIF, JPEG 2000, CR3), que não abrem num <video>.
 */
const MARCA_DE_VIDEO = /^(iso[2-9a-m]|mp4[12]|mp71|avc1|av01|M4V[ HP]|qt {2}|3g[2egprs].|dash|cmfc|msdh|msix|MSNV|XAVC|mmp4|f4v )$/;

/** Que arquivo é, pelos primeiros bytes; null = nenhum dos aceitos. O nome e o tipo que o navegador diz não contam. */
export function formatoDoArquivo(comeco: Uint8Array): { tipo: TipoDeAnexo; formato: string } | null {
  const texto = (de: number, ate: number): string => String.fromCharCode(...comeco.subarray(de, ate));
  if (comeco[0] === 0xff && comeco[1] === 0xd8 && comeco[2] === 0xff) return { tipo: 'imagem', formato: 'image/jpeg' };
  if (comeco[0] === 0x89 && texto(1, 8) === 'PNG\r\n\x1a\n') return { tipo: 'imagem', formato: 'image/png' };
  if (texto(0, 6) === 'GIF87a' || texto(0, 6) === 'GIF89a') return { tipo: 'imagem', formato: 'image/gif' };
  if (texto(0, 4) === 'RIFF' && texto(8, 12) === 'WEBP') return { tipo: 'imagem', formato: 'image/webp' };
  if (texto(0, 5) === '%PDF-') return { tipo: 'pdf', formato: 'application/pdf' };
  if (comeco[0] === 0x1a && comeco[1] === 0x45 && comeco[2] === 0xdf && comeco[3] === 0xa3) return { tipo: 'video', formato: 'video/webm' };
  // o tamanho da primeira caixa vem antes do nome dela e é pequeno: o primeiro byte é sempre 0
  if (comeco[0] === 0 && texto(4, 8) === 'ftyp' && MARCA_DE_VIDEO.test(texto(8, 12))) return { tipo: 'video', formato: 'video/mp4' };
  return null;
}
