import { gunzipSync, gzipSync } from 'node:zlib';
import type { Papel } from '../shared/contrato';
import {
  type AvisoDosStats, type ContagemDosStats, contarStats, ehStats, type RecusaDosStats, RECUSAS_DOS_STATS, type RespostaAdminStats, type RespostaDoEnvioDosStats, type Stats, STATS_ATRASADOS_DEPOIS_DE, statsEncolheram, statsVazios,
} from '../shared/stats';
import { estaAVista } from '../shared/visao';
import type { Banco } from './banco';
import { sha256 } from './cripto';
import { ajustesDaChave, exigirAssinatura } from './dados';
import { CABECALHOS_DOS_DADOS, type Contexto, pais, Recusa } from './pedido';
import { exigirAdministrador, quemOlha } from './sessoes';
import { escondidosDe } from './visao';

/** O banco não aceita uma linha de mais de 2 MB. Hoje são uns 630 KB. */
const MAXIMO_COMPRIMIDO = 1_900_000;
const MAXIMO_ABERTO = 20 * 1024 * 1024;
/** Quantas versões anteriores dá para trazer de volta. */
const ANTERIORES_GUARDADAS = 5;

interface LinhaDoStats extends Record<string, string | number | ArrayBuffer> {
  versao: string;
  corpo: ArrayBuffer;
  tamanho: number;
  recebido_em: number;
}

// ---------------------------------------------------------------- o que fica nos ajustes

interface Ajustes {
  /** A última coleta que entrou ou que veio igual à que está no ar. */
  stats_conferidos_em: number;
  /** O tamanho da que está no ar. `versao` diz de qual é: a que chegou antes de isto existir é contada do conteúdo. */
  stats_contagem: { versao: string; contagem: ContagemDosStats };
  stats_recusa: NonNullable<RespostaAdminStats['recusa']>;
  stats_pausa: NonNullable<RespostaAdminStats['pausa']>;
}
function ler<N extends keyof Ajustes>(b: Banco, nome: N): Ajustes[N] | null {
  const guardado = b.lerAjuste(nome);
  return guardado === null ? null : (JSON.parse(guardado) as Ajustes[N]);
}
const gravar = <N extends keyof Ajustes>(b: Banco, nome: N, valor: Ajustes[N] | null): void => b.gravarAjuste(nome, valor === null ? null : JSON.stringify(valor));

const noAr = (b: Banco) => b.um<{ versao: string; recebido_em: number }>('SELECT versao, recebido_em FROM stats WHERE id = 1');
const corpoNoAr = (b: Banco): ArrayBuffer => b.um<{ corpo: ArrayBuffer }>('SELECT corpo FROM stats WHERE id = 1')!.corpo;
const abrir = (corpo: ArrayBuffer): unknown => JSON.parse(gunzipSync(new Uint8Array(corpo)).toString('utf8'));

/** null = não há com o que comparar: nada chegou ainda, ou o que está no ar entrou antes de o site conferir o que chega e não serve de régua. */
function contagemNoAr(b: Banco): ContagemDosStats | null {
  const atual = noAr(b);
  if (!atual) return null;
  const guardada = ler(b, 'stats_contagem');
  if (guardada?.versao === atual.versao) return guardada.contagem;
  const stats = abrir(corpoNoAr(b));
  if (!ehStats(stats)) return null;
  const contagem = contarStats(stats);
  gravar(b, 'stats_contagem', { versao: atual.versao, contagem });
  return contagem;
}

// ---------------------------------------------------------------- o que chega do coletor

/**
 * O que muda a cada coleta sem que os dados mudem, e o recado "encolheu mesmo", não contam na versão: a mesma coleta repetida é
 * reconhecida, e quem já tem os dados não baixa de novo.
 */
function versaoDosStats(stats: Stats): string {
  // (o que é undefined não sai no JSON)
  const meta = { ...stats.meta, coletado_em: undefined, processado_em: undefined };
  return sha256(JSON.stringify({ ...stats, meta, aceitar_queda: undefined })).toString('hex');
}

function conferir(corpo: Uint8Array): { stats: Stats; contagem: ContagemDosStats; tamanho: number } {
  let aberto: Buffer;
  try {
    aberto = gunzipSync(corpo, { maxOutputLength: MAXIMO_ABERTO });
  } catch (erro) {
    throw new Recusa((erro as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE' ? 'grande_demais' : 'formato');
  }
  let stats: unknown;
  try {
    stats = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(aberto));
  } catch {
    throw new Recusa('formato');
  }
  if (!ehStats(stats)) throw new Recusa('formato');
  const contagem = contarStats(stats);
  if (statsVazios(contagem)) throw new Recusa('vazia');
  return { stats, contagem, tamanho: aberto.byteLength };
}

export async function gravarStats(b: Banco, c: Contexto): Promise<Response> {
  const { corpo } = await exigirAssinatura(b, c, MAXIMO_COMPRIMIDO, 'stats');
  try {
    return c.json(guardar(b, corpo));
  } catch (erro) {
    const codigo = erro instanceof Recusa && RECUSAS_DOS_STATS.find((r) => r === erro.codigo);
    if (codigo) b.transacao(() => anotarRecusa(b, codigo));
    throw erro;
  }
}

/** O mesmo problema, um dia depois do outro, entra no registro uma vez só. */
function anotarRecusa(b: Banco, codigo: RecusaDosStats): void {
  if (ler(b, 'stats_recusa')?.codigo !== codigo) b.anotar('stats_recusados', { detalhe: { codigo } });
  gravar(b, 'stats_recusa', { codigo, quando: b.agora() });
}

function guardar(b: Banco, corpo: Uint8Array): RespostaDoEnvioDosStats {
  if (ler(b, 'stats_pausa')) return { situacao: 'pausada', tamanho: 0 };
  // (a que está no ar é contada antes de abrir a nova: as duas abertas ao mesmo tempo ocupariam memória demais)
  const antes = contagemNoAr(b);
  const { stats, contagem, tamanho } = conferir(corpo);
  const aceitarQueda = (stats as Stats & { aceitar_queda?: unknown }).aceitar_queda === true;
  if (antes && !aceitarQueda && statsEncolheram(antes, contagem)) throw new Recusa('muito_menor');
  const versao = versaoDosStats(stats);

  return b.transacao(() => {
    const agora = b.agora();
    const igual = noAr(b)?.versao === versao;
    // (sem contagem, a que estava no ar não servia: não há por que voltar a ela)
    if (!igual && antes) guardarAnterior(b, antes, versao);
    gravar(b, 'stats_conferidos_em', agora);
    gravar(b, 'stats_recusa', null);
    if (igual) return { situacao: 'sem_mudanca', tamanho };
    b.rodar('INSERT OR REPLACE INTO stats (id, versao, corpo, tamanho, recebido_em) VALUES (1, ?, ?, ?, ?)', versao, corpo.slice().buffer, tamanho, agora);
    gravar(b, 'stats_contagem', { versao, contagem });
    b.anotar('stats_recebidos', { detalhe: { tamanho } });
    return { situacao: 'gravada', tamanho };
  });
}

/** A que está no ar vai para a lista, e `entra`, a que toma o lugar dela, sai: a lista só tem o que não está no ar, cada uma uma vez. */
function guardarAnterior(b: Banco, contagem: ContagemDosStats, entra: string): void {
  const { versao, recebido_em } = noAr(b)!;
  b.rodar('DELETE FROM stats_de_antes WHERE versao IN (?, ?)', versao, entra);
  b.rodar('INSERT INTO stats_de_antes (versao, corpo, tamanho, recebido_em, conferido_em, contagem) SELECT versao, corpo, tamanho, recebido_em, ?, ? FROM stats WHERE id = 1', conferidosEm(b, recebido_em), JSON.stringify(contagem));
  b.rodar('DELETE FROM stats_de_antes WHERE id NOT IN (SELECT id FROM stats_de_antes ORDER BY id DESC LIMIT ?)', ANTERIORES_GUARDADAS);
}

// ---------------------------------------------------------------- quem lê

/** As abas da tela, e a parte dos dados que é só de cada uma. */
const ABAS = ['times', 'bombsites', 'jogadores', 'operadores'] as const;
type Aba = (typeof ABAS)[number];

/** O que esta conta não vê sai dos dados. Os nomes dos times ficam: são o filtro das outras abas. */
function semAsEscondidas(stats: Stats, escondidas: readonly Aba[]): Stats {
  const cortado = { ...stats };
  for (const aba of escondidas) {
    if (aba === 'times') cortado.times = Object.fromEntries(Object.entries(stats.times).map(([nome, { logo }]) => [nome, { logo, mapas: {} }]));
    else cortado[aba] = {};
  }
  return cortado;
}

/** Os últimos cortes, na memória: abrir e fechar os dados leva uma fração de segundo, e o time todo pede o mesmo. */
const GUARDADOS = 2;
const prontos = new Map<string, Uint8Array>();
function cortados(b: Banco, chave: string, escondidas: readonly Aba[]): Uint8Array {
  const guardado = prontos.get(chave);
  if (guardado) return guardado;
  const pronto = new Uint8Array(gzipSync(JSON.stringify(semAsEscondidas(abrir(corpoNoAr(b)) as Stats, escondidas))));
  prontos.set(chave, pronto);
  for (const velho of prontos.keys()) if (prontos.size > GUARDADOS) prontos.delete(velho);
  return pronto;
}

function escondidasDe(b: Banco, papel: Papel): Aba[] {
  const escondidos = new Set(escondidosDe(b, papel));
  if (!estaAVista(escondidos, 'stats')) throw new Recusa('nao_existe');
  return ABAS.filter((aba) => !estaAVista(escondidos, `stats.${aba}`));
}

const conferidosEm = (b: Banco, recebidoEm: number): number => ler(b, 'stats_conferidos_em') ?? recebidoEm;

function avisoDe(b: Banco, recebidoEm: number | undefined): AvisoDosStats | null {
  if (ler(b, 'stats_pausa')) return 'pausada';
  if (ler(b, 'stats_recusa')) return 'recusada';
  return recebidoEm !== undefined && b.agora() - conferidosEm(b, recebidoEm) > STATS_ATRASADOS_DEPOIS_DE ? 'atrasada' : null;
}

export function lerStats(b: Banco, c: Contexto): Response {
  const { papel } = quemOlha(b, c, { renovar: false }).pessoa;
  const escondidas = escondidasDe(b, papel);
  const atual = noAr(b);
  if (!atual) throw new Recusa('sem_dados');

  const versao = escondidas.length ? `${atual.versao}-sem-${escondidas.join('-')}` : atual.versao;
  const cabecalhos = new Headers(CABECALHOS_DOS_DADOS);
  cabecalhos.set('ETag', `"${versao}"`);
  cabecalhos.set('X-Recebida-Em', String(atual.recebido_em));
  cabecalhos.set('X-Conferida-Em', String(conferidosEm(b, atual.recebido_em)));
  const aviso = papel === 'admin' ? avisoDe(b, atual.recebido_em) : null;
  if (aviso) cabecalhos.set('X-Aviso', aviso);

  const pedidas = (c.req.header('If-None-Match') ?? '').split(',').map((v) => v.trim().replace(/^W\//, ''));
  if (pedidas.includes(`"${versao}"`)) return new Response(null, { status: 304, headers: cabecalhos });

  const corpo = escondidas.length ? cortados(b, versao, escondidas) : new Uint8Array(corpoNoAr(b));
  cabecalhos.set('Content-Type', 'application/json; charset=utf-8');
  cabecalhos.set('Content-Encoding', 'gzip');
  return new Response(corpo as BodyInit, { headers: cabecalhos, encodeBody: 'manual' });
}

// ---------------------------------------------------------------- o administrador

export function painelDosStats(b: Banco): RespostaAdminStats {
  const atual = noAr(b);
  const contagem = contagemNoAr(b);
  const criadaEm = b.lerAjuste(ajustesDaChave('stats').em);
  return {
    atual: atual && { recebidaEm: atual.recebido_em, conferidaEm: conferidosEm(b, atual.recebido_em), contagem: contagem ?? { mapas: 0, eventos: 0, times: 0, jogadores: 0, operadores: 0, bombsites: 0, rounds: 0 } },
    aviso: avisoDe(b, atual?.recebido_em),
    recusa: ler(b, 'stats_recusa'),
    pausa: ler(b, 'stats_pausa'),
    anteriores: b
      .todos<{ id: number; conferido_em: number; contagem: string }>('SELECT id, conferido_em, contagem FROM stats_de_antes ORDER BY id DESC')
      .map((l) => ({ id: l.id, conferidaEm: l.conferido_em, contagem: JSON.parse(l.contagem) as ContagemDosStats })),
    chave: { existe: criadaEm !== null, criadaEm: criadaEm === null ? null : Number(criadaEm) },
  };
}

/**
 * Põe uma versão anterior no ar e pausa: a próxima coleta traria de volta o que o administrador acabou de tirar. A que estava no ar vai
 * para a lista das anteriores, então dá para se arrepender.
 */
export function voltarStats(b: Banco, c: Contexto, id: number): Response {
  const contagem = contagemNoAr(b);
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const volta = b.um<LinhaDoStats & { conferido_em: number; contagem: string }>('SELECT versao, corpo, tamanho, recebido_em, conferido_em, contagem FROM stats_de_antes WHERE id = ?', id);
    if (!volta) throw new Recusa('estado_errado');
    b.rodar('DELETE FROM stats_de_antes WHERE id = ?', id);
    if (contagem) guardarAnterior(b, contagem, volta.versao);
    b.rodar('INSERT OR REPLACE INTO stats (id, versao, corpo, tamanho, recebido_em) VALUES (1, ?, ?, ?, ?)', volta.versao, volta.corpo, volta.tamanho, volta.recebido_em);
    gravar(b, 'stats_contagem', { versao: volta.versao, contagem: JSON.parse(volta.contagem) as ContagemDosStats });
    // a data na tela passa a ser a desta versão
    gravar(b, 'stats_conferidos_em', volta.conferido_em);
    gravar(b, 'stats_recusa', null);
    gravar(b, 'stats_pausa', { quem: quem.nome, quando: b.agora() });
    b.anotar('voltou_stats', { quem: quem.nome, pais: pais(c) });
  });
  return c.json(painelDosStats(b));
}

export function retomarStats(b: Banco, c: Contexto): Response {
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    if (!ler(b, 'stats_pausa')) return;
    gravar(b, 'stats_pausa', null);
    b.anotar('retomou_stats', { quem: quem.nome, pais: pais(c) });
  });
  return c.json(painelDosStats(b));
}
