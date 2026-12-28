import type { Pessoa } from '../shared/contrato';
import { daComissao, MAXIMO_DO_ANEXO, MAXIMO_DO_NOME_DO_ANEXO, type RespostaDoAnexo, type TipoDeAnexo } from '../shared/goals';
import type { Banco } from './banco';
import { sortear } from './cripto';
import { disposicao, lerFaixa } from './entrega';
import { CABECALHOS_DOS_DADOS, type Contexto, descartarCorpo, lerCampos, Recusa } from './pedido';
import { exigirSessao } from './sessoes';
import { exigirGoals, goalsAVista, veGoals } from './visao';

/**
 * Os arquivos dos goals. Aqui fica o cadastro de cada um e a porta: a sessão e a visão são conferidas a cada pedido. Os
 * bytes moram em outro objeto (arquivo.ts) e só passam por aqui em fluxo, sem juntar na memória do Banco.
 */
const MB = 1024 * 1024;
/** O tamanho de cada pedaço do envio. */
const PEDACO = 4 * MB;
const MAIOR_ANEXO = Math.max(...Object.values(MAXIMO_DO_ANEXO));
/** O plano grátis dá 5 GB para a conta inteira. */
const MAXIMO_SOMADO = 4 * 1024 * MB;
/** De cada Player: um só não gasta o lugar de todos. */
const MAXIMO_DO_PLAYER = 1024 * MB;
/** Envios que ainda não viraram goal, por pessoa: começar mais um joga fora o mais velho. */
const MAXIMO_DE_SOLTOS = 3;

const arquivo = (b: Banco, id: string) => b.ambiente.ARQUIVO.getByName(id);

interface LinhaDoAnexo extends Record<string, string | number | null> {
  id: string;
  dono: string;
  goal_id: string | null;
  nome: string;
  tamanho: number;
  chegou: number;
  tipo: TipoDeAnexo | null;
  formato: string | null;
}

// ---------------------------------------------------------------- o envio

/** Sem caracteres de controle nem barras, no tamanho certo e com a extensão no lugar. */
function limparNomeDoArquivo(nome: string): string {
  const limpo = nome.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}/\\]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (limpo === '') throw new Recusa('campo_invalido', { campo: 'nome' });
  if (limpo.length <= MAXIMO_DO_NOME_DO_ANEXO) return limpo;
  const fim = /\.\w{1,9}$/.exec(limpo)?.[0] ?? '';
  // o corte pode cair no meio de um emoji: a metade que sobra sai
  return limpo.slice(0, MAXIMO_DO_NOME_DO_ANEXO - fim.length).replace(/\p{Cs}$/u, '').trimEnd() + fim;
}

/** Abre um envio: confere o tamanho e o espaço e dá o id para mandar os pedaços. */
export async function comecarEnvio(b: Banco, c: Contexto): Promise<Response> {
  const campos = await lerCampos(c, { nome: 1000, tamanho: 15 });
  const nome = limparNomeDoArquivo(campos.nome);
  if (!/^[1-9]\d*$/.test(campos.tamanho)) throw new Recusa('campo_invalido', { campo: 'tamanho' });
  const tamanho = Number(campos.tamanho);
  if (tamanho > MAIOR_ANEXO) throw new Recusa('grande_demais');
  const id = sortear(12);
  const saem = b.transacao(() => {
    const quem = exigirGoals(b, c);
    const velhos = b
      .todos<{ id: string }>('SELECT id FROM anexos WHERE dono = ? AND goal_id IS NULL AND saindo = 0 ORDER BY criado_em DESC, rowid DESC', quem.id)
      .slice(MAXIMO_DE_SOLTOS - 1)
      .map((l) => l.id);
    for (const velho of velhos) b.rodar('UPDATE anexos SET saindo = 1 WHERE id = ?', velho);
    // o que ficou marcado de outra vez e ainda não saiu continua ocupando espaço: conta
    const guardados = b.todos<{ id: string; dono: string; tamanho: number }>('SELECT id, dono, tamanho FROM anexos').filter((l) => !velhos.includes(l.id));
    const somar = (linhas: typeof guardados) => linhas.reduce((soma, l) => soma + l.tamanho, tamanho);
    if (somar(guardados) > MAXIMO_SOMADO || (!daComissao(quem.papel) && somar(guardados.filter((l) => l.dono === quem.id)) > MAXIMO_DO_PLAYER)) throw new Recusa('sem_espaco');
    b.rodar('INSERT INTO anexos (id, dono, nome, tamanho, criado_em) VALUES (?, ?, ?, ?, ?)', id, quem.id, nome, tamanho, b.agora());
    return velhos;
  });
  await apagarArquivos(b, saem);
  const resposta: RespostaDoAnexo = { id, pedaco: PEDACO };
  return c.json(resposta, 201);
}

/** O envio aberto desta pessoa. O dos outros, o que já virou goal e o que foi apagado são a mesma coisa: não existem. */
function meuEnvio(b: Banco, c: Contexto, id: string): LinhaDoAnexo {
  const quem = exigirGoals(b, c);
  const anexo = b.um<LinhaDoAnexo>('SELECT * FROM anexos WHERE id = ? AND dono = ? AND goal_id IS NULL AND saindo = 0', id, quem.id);
  if (!anexo) throw new Recusa('nao_existe');
  return anexo;
}

/**
 * Um pedaço do arquivo, na ordem. O que já chegou não é gravado de novo: quem ficou sem a resposta manda outra vez sem medo.
 * Enquanto os bytes passam, o banco atende os outros; por isso a conta e o envio são conferidos antes e depois.
 */
export async function receberPedaco(b: Banco, c: Contexto, id: string, n: string): Promise<Response> {
  let anexo: LinhaDoAnexo;
  const inicio = Number(n) * PEDACO;
  try {
    if (!/^\d{1,9}$/.test(n)) throw new Recusa('pedido_invalido');
    anexo = meuEnvio(b, c, id);
    if (inicio >= anexo.tamanho) throw new Recusa('grande_demais');
    if (inicio > anexo.chegou) throw new Recusa('envio_incompleto');
  } catch (erro) {
    await descartarCorpo(c.req.raw);
    throw erro;
  }
  if (inicio < anexo.chegou) {
    await descartarCorpo(c.req.raw);
    return c.json({ ok: true });
  }

  const recebido = await arquivo(b, id).receber(c.req.raw.body as ReadableStream<Uint8Array> | null, {
    inicio,
    tamanho: Math.min(PEDACO, anexo.tamanho - inicio),
    total: anexo.tamanho,
  });
  if ('erro' in recebido) {
    // de um tipo que o site não aceita, ou maior que o dito: não tem conserto, e o envio inteiro sai
    if (recebido.erro === 'tipo_de_arquivo' || recebido.erro === 'grande_demais') await largarEnvio(b, id);
    throw new Recusa(recebido.erro);
  }
  b.transacao(() => {
    const agora = meuEnvio(b, c, id);
    if (recebido.chegou <= agora.chegou) return;
    b.rodar('UPDATE anexos SET chegou = ? WHERE id = ?', recebido.chegou, id);
    if (recebido.formato) b.rodar('UPDATE anexos SET tipo = ?, formato = ? WHERE id = ?', recebido.formato.tipo, recebido.formato.formato, id);
  });
  return c.json({ ok: true });
}

/** Desiste de um envio que ainda não está em goal nenhum. */
export async function desistirDoEnvio(b: Banco, c: Contexto, id: string): Promise<Response> {
  meuEnvio(b, c, id);
  await largarEnvio(b, id);
  return c.json({ ok: true });
}

// ---------------------------------------------------------------- no goal

/** Põe no goal um envio inteiro de quem está pedindo. Se ele não serve mais, o caminho é o mesmo: enviar de novo. */
export function prenderAnexo(b: Banco, quem: Pessoa, id: string, goal: string): void {
  const inteiro = b.um('SELECT 1 AS sim FROM anexos WHERE id = ? AND dono = ? AND goal_id IS NULL AND saindo = 0 AND chegou = tamanho', id, quem.id);
  if (!inteiro) throw new Recusa('envio_incompleto', { campo: 'anexo' });
  b.rodar('UPDATE anexos SET goal_id = ? WHERE id = ?', goal, id);
}

/**
 * Tira o anexo do goal e marca para sair: daqui em diante ele não vale para ninguém. Devolve os ids para quem chama apagar
 * os bytes, depois da transação.
 */
export const soltarDoGoal = (b: Banco, goal: string): string[] =>
  b.todos<{ id: string }>('UPDATE anexos SET goal_id = NULL, saindo = 1 WHERE goal_id = ? RETURNING id', goal).map((l) => l.id);

/** Marca para sair os envios esquecidos: quem começou não salvou o goal. */
export function marcarEsquecidos(b: Banco, antesDe: number): void {
  b.rodar('UPDATE anexos SET saindo = 1 WHERE goal_id IS NULL AND criado_em < ?', antesDe);
}

function largarEnvio(b: Banco, id: string): Promise<void> {
  b.rodar('UPDATE anexos SET saindo = 1 WHERE id = ? AND goal_id IS NULL', id);
  return apagarArquivos(b, [id]);
}

/**
 * Apaga os bytes do que está marcado (sem "so", tudo). O cadastro só some depois que o objeto confirmou: o que falhar
 * continua marcado, e a faxina do dia seguinte tenta de novo.
 */
export async function apagarArquivos(b: Banco, so?: readonly string[]): Promise<void> {
  for (const { id } of b.todos<{ id: string }>('SELECT id FROM anexos WHERE saindo = 1')) {
    if (so && !so.includes(id)) continue;
    try {
      await arquivo(b, id).apagar();
      b.rodar('DELETE FROM anexos WHERE id = ? AND saindo = 1', id);
    } catch (erro) {
      console.error('um anexo não foi apagado; a faxina tenta de novo', erro instanceof Error ? erro.message : 'desconhecido');
    }
  }
}

// ---------------------------------------------------------------- a entrega

/** O arquivo, inteiro ou a parte pedida. Preso a um goal, vale a visão do goal; solto, só para quem mandou, enquanto vir a aba. */
export async function entregarAnexo(b: Banco, c: Contexto, id: string): Promise<Response> {
  const { pessoa } = exigirSessao(b, c, { renovar: false });
  const anexo = b.um<LinhaDoAnexo & { jogador: string | null; privado: number | null; criador: string | null }>(
    'SELECT a.*, g.jogador, g.privado, g.dono AS criador FROM anexos a LEFT JOIN goals g ON g.id = a.goal_id WHERE a.id = ? AND a.saindo = 0 AND a.chegou = a.tamanho',
    id,
  );
  if (!anexo) throw new Recusa('nao_existe');
  const podeVer =
    anexo.goal_id === null
      ? anexo.dono === pessoa.id && veGoals(b, pessoa)
      : goalsAVista(b, pessoa)({ jogador: anexo.jogador, privado: anexo.privado === 1, dono: anexo.criador });
  if (!podeVer) throw new Recusa('nao_existe');

  const { tamanho } = anexo;
  // o conteúdo de um id nunca muda: o id basta para o navegador saber que a cópia dele serve
  const etag = `"${id}"`;
  const cabecalhos = new Headers(CABECALHOS_DOS_DADOS);
  // o navegador guarda a cópia, mas pergunta antes de usar: a sessão e a visão são conferidas a cada vez
  cabecalhos.set('Cache-Control', 'private, no-cache, no-transform');
  cabecalhos.set('ETag', etag);
  cabecalhos.set('Accept-Ranges', 'bytes');
  const jaTem = (c.req.header('If-None-Match') ?? '').split(',').map((v) => v.trim().replace(/^W\//, ''));
  if (jaTem.includes(etag)) return new Response(null, { status: 304, headers: cabecalhos });

  const mesmaCopia = (c.req.header('If-Range') ?? etag) === etag;
  const parte = c.req.method === 'GET' && mesmaCopia ? lerFaixa(c.req.header('Range') ?? '', tamanho) : null;
  if (parte === 'fora') {
    cabecalhos.set('Content-Range', `bytes */${tamanho}`);
    return new Response(null, { status: 416, headers: cabecalhos });
  }
  const { de, ate } = parte ?? { de: 0, ate: tamanho - 1 };
  cabecalhos.set('Content-Type', anexo.formato!);
  cabecalhos.set('Content-Disposition', disposicao(anexo.nome, anexo.formato!));
  cabecalhos.set('Content-Length', String(ate - de + 1));
  if (parte) cabecalhos.set('Content-Range', `bytes ${de}-${ate}/${tamanho}`);
  if (c.req.method === 'HEAD') return new Response(null, { headers: cabecalhos });
  const corpo = await arquivo(b, id).ler(de, ate);
  if (!corpo) throw new Recusa('nao_existe'); // apagado agora mesmo
  return new Response(corpo, { status: parte ? 206 : 200, headers: cabecalhos });
}
