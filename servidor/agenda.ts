import { type EnvioDaAgenda, type EventoDaAgenda, FORMATO_DA_AGENDA, MAXIMO_DE_EVENTOS, MAXIMO_DO_TITULO, type RespostaDaAgenda, type RespostaDoEnvioDaAgenda } from '../shared/agenda';
import type { Papel } from '../shared/contrato';
import { ehDia } from '../shared/goals';
import { estaAVista } from '../shared/visao';
import type { Banco } from './banco';
import { sha256 } from './cripto';
import { exigirAssinatura } from './dados';
import { type Contexto, Recusa } from './pedido';
import { exigirSessao } from './sessoes';
import { escondidosDe } from './visao';

/** Folgado para o máximo de eventos, todos com o nome mais comprido. */
const MAXIMO = 200 * 1024;

interface LinhaDaAgenda extends Record<string, string | number> {
  /** Os eventos, já conferidos, em JSON. */
  corpo: string;
  de: string;
  ate: string;
  recebida_em: number;
  enviada_em: number;
  versao: string;
}
const guardada = (b: Banco): LinhaDaAgenda | null => b.um<LinhaDaAgenda>('SELECT corpo, de, ate, recebida_em, enviada_em, versao FROM agenda');

/** O que o script da planilha leu da agenda do Google. Ou entra tudo, ou nada muda. Não vai para o registro: chega várias vezes por dia. */
export async function receberAgenda(b: Banco, c: Contexto): Promise<Response> {
  const { corpo, enviadaEm } = await exigirAssinatura(b, c, MAXIMO);
  const { de, ate, eventos } = conferir(corpo);
  const texto = JSON.stringify(eventos);
  const versao = sha256([de, ate, texto].join('\n')).toString('hex');
  const antes = guardada(b);
  const igual = antes?.versao === versao;
  if (igual) {
    b.rodar('UPDATE agenda SET recebida_em = ?, enviada_em = MAX(enviada_em, ?)', b.agora(), enviadaEm);
  } else {
    if (antes && enviadaEm < antes.enviada_em) throw new Recusa('velha');
    b.rodar('INSERT OR REPLACE INTO agenda (id, corpo, de, ate, recebida_em, enviada_em, versao) VALUES (1, ?, ?, ?, ?, ?, ?)', texto, de, ate, b.agora(), enviadaEm, versao);
  }
  const resposta: RespostaDoEnvioDaAgenda = { situacao: igual ? 'sem_mudanca' : 'gravada', eventos: eventos.length };
  return c.json(resposta);
}

const vemAgenda = (b: Banco, papel: Papel): boolean => estaAVista(new Set(escondidosDe(b, papel)), 'inicio.agenda');

/** O último dia que o script leu; null = nunca chegou, ou a conta não vê o quadrado. */
export const agendaAte = (b: Banco, papel: Papel): string | null => (vemAgenda(b, papel) ? (b.um<{ ate: string }>('SELECT ate FROM agenda')?.ate ?? null) : null);

/** Quem não vê o quadrado recebe o mesmo que receberia se a agenda não existisse. */
export function lerAgenda(b: Banco, c: Contexto): Response {
  const { papel } = exigirSessao(b, c).pessoa;
  if (!vemAgenda(b, papel)) throw new Recusa('nao_existe');
  const l = guardada(b);
  const resposta: RespostaDaAgenda = { agenda: l && { eventos: JSON.parse(l.corpo) as EventoDaAgenda[], de: l.de, ate: l.ate, recebidaEm: l.recebida_em } };
  return c.json(resposta);
}

// ---------------------------------------------------------------- conferir

function conferir(corpo: Uint8Array): EnvioDaAgenda {
  let dado: unknown;
  try {
    dado = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(corpo));
  } catch {
    throw new Recusa('formato');
  }
  const { formato, de, ate, eventos } = soCom(dado, ['formato', 'de', 'ate', 'eventos']);
  if (formato !== FORMATO_DA_AGENDA || !Array.isArray(eventos) || eventos.length > MAXIMO_DE_EVENTOS) throw new Recusa('formato');
  return { formato, ...dias(de, ate), eventos: eventos.map(conferirEvento) };
}

function conferirEvento(dado: unknown): EventoDaAgenda {
  const deDiaInteiro = typeof dado === 'object' && dado !== null && 'de' in dado;
  const { titulo, de, ate, inicio, fim } = soCom(dado, deDiaInteiro ? ['titulo', 'de', 'ate'] : ['titulo', 'inicio', 'fim']);
  if (typeof titulo !== 'string' || titulo.length > MAXIMO_DO_TITULO) throw new Recusa('formato');
  const limpo = limparTitulo(titulo);
  if (deDiaInteiro) return { titulo: limpo, ...dias(de, ate) };
  if (!ehHora(inicio) || !ehHora(fim) || fim < inicio) throw new Recusa('formato');
  return { titulo: limpo, inicio, fim };
}

/** Exatamente estes campos: um que sobra pode ser algo da agenda que não devia ter saído da conta do dono (convidados, lugar, descrição). */
function soCom(dado: unknown, campos: readonly string[]): Record<string, unknown> {
  if (typeof dado !== 'object' || dado === null || Array.isArray(dado)) throw new Recusa('formato');
  const vieram = Object.keys(dado);
  if (vieram.length !== campos.length || !campos.every((campo) => Object.hasOwn(dado, campo))) throw new Recusa('formato');
  return dado as Record<string, unknown>;
}

function dias(de: unknown, ate: unknown): { de: string; ate: string } {
  if (typeof de !== 'string' || typeof ate !== 'string' || !ehDia(de) || !ehDia(ate) || ate < de) throw new Recusa('formato');
  return { de, ate };
}

/** Milissegundos inteiros, deste século (como em ehDia): segundos no lugar de milissegundos não passam. */
const ehHora = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= Date.UTC(2000, 0) && (x as number) < Date.UTC(2100, 0);

/** Numa linha só e sem nada que não se vê (o que liga as partes de um emoji fica). */
const limparTitulo = (titulo: string): string => titulo.replace(/[^\P{C}\u200d]|\s/gu, ' ').replace(/ {2,}/g, ' ').trim();
