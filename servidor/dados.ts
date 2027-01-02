import { gunzipSync } from 'node:zlib';
import type { AvisoDaRemessa, NomeDaTabela, Remessa, RespostaAdminDados, RespostaChaveDeEnvio, RespostaDaConferencia, RespostaDeErro, RespostaDoEnvio, RespostaSituacaoDosDados, ResumoDaRemessa } from '../shared/contrato';
import { agendaAte } from './agenda';
import type { Banco } from './banco';
import { type Contagem, conferirRemessa, contarTabelas, encolheu, REGRA_DA_CONTAGEM } from './conferir-remessa';
import { chaveDe, hmac, iguais, juntar, sha256, sortear } from './cripto';
import { versaoDasLogos } from './logos';
import { CABECALHOS_DOS_DADOS, type Contexto, descartarCorpo, lerCorpo, pais, Recusa } from './pedido';
import { exigirAdministrador, quemOlha } from './sessoes';
import { DIA, MINUTO } from './tempo';
import { corteDe, cortada, escondidosDe, versaoDoCorte } from './visao';

/**
 * Os tetos dão folga larga para anos de treino na mesma planilha e ainda cabem na memória do servidor (128 MB, contando
 * as cópias).
 */
const MAXIMO_COMPRIMIDO = 3 * 1024 * 1024;
const MAXIMO_ABERTO = 20 * 1024 * 1024;
const PEDACO = 1024 * 1024;
const FOLGA_DO_RELOGIO = 10 * MINUTO;

interface LinhaDaRemessa extends Record<string, string | number> {
  id: number;
  estado: string;
  versao: string;
  enviada_em: number;
  recebida_em: number;
  tamanho: number;
  tamanho_aberto: number;
  contagem: string;
  avisos: string;
}
const COLUNAS = 'id, estado, versao, enviada_em, recebida_em, tamanho, tamanho_aberto, contagem, avisos';
const acharPorEstado = (b: Banco, estado: 'atual' | 'segurada' | 'descartada'): LinhaDaRemessa | null =>
  b.um<LinhaDaRemessa>(`SELECT ${COLUNAS} FROM remessas WHERE estado = ?`, estado);

/** O que foi guardado, comprimido como veio. */
const conteudoDe = (b: Banco, id: number): Uint8Array =>
  juntar(b.todos<{ conteudo: ArrayBuffer }>('SELECT conteudo FROM pedacos WHERE remessa_id = ? ORDER BY ordem', id).map((p) => new Uint8Array(p.conteudo)));

/** A que está no ar, para quem precisa ler algo dela; abrir custa, então só quando a versão é outra. */
export function remessaNoAr(b: Banco): { versao: string; abrir: () => Remessa } | null {
  const atual = acharPorEstado(b, 'atual');
  return atual && { versao: atual.versao, abrir: () => JSON.parse(gunzipSync(conteudoDe(b, atual.id)).toString('utf8')) as Remessa };
}

/** A contagem de uma remessa guardada, no jeito de contar de hoje. Contada de outro jeito, é refeita do conteúdo, uma vez só. */
function contagemDe(b: Banco, l: LinhaDaRemessa): Contagem {
  const guardada = JSON.parse(l.contagem) as Contagem & { regra?: number };
  if (guardada.regra === REGRA_DA_CONTAGEM) return guardada;
  const { tabelas } = JSON.parse(gunzipSync(conteudoDe(b, l.id)).toString('utf8')) as Remessa;
  const contagem = contarTabelas(tabelas);
  b.rodar('UPDATE remessas SET contagem = ? WHERE id = ?', escreverContagem(contagem), l.id);
  return contagem;
}
const escreverContagem = (contagem: Contagem): string => JSON.stringify({ ...contagem, regra: REGRA_DA_CONTAGEM });

/**
 * O que encolheu demais em relação à que está no ar; vazio = pode entrar. O tamanho das anteriores não serve de desculpa: um lote novo
 * seguido da aba apagada também volta ao tamanho de antes. O que veio por engano já não conta (`contar`).
 */
const oQueEncolheu = (b: Banco, atual: LinhaDaRemessa | null, nova: Contagem): AvisoDaRemessa[] => (atual ? encolheu(contagemDe(b, atual), nova) : []);

// ---------------------------------------------------------------- o que chega da planilha

/** Quem manda dados assinados: o script da planilha e o coletor das partidas oficiais. Cada um tem a sua senha, e uma não abre as rotas do outro. */
export type QuemEnvia = 'envio' | 'partidas' | 'stats';
/** Os ajustes de cada senha: o sal, quando foi gerada e por quem. */
export const ajustesDaChave = (de: QuemEnvia) => ({ sal: `chave_${de}_sal`, em: `chave_${de}_em`, autor: `chave_${de}_de` });

/** A senha sai do SEGREDO e de um sal guardado aqui: trocar o sal troca a senha, e o banco sozinho não a revela. */
const chaveDeEnvio = (b: Banco, sal: string, de: QuemEnvia): string => hmac(chaveDe(b.ambiente.SEGREDO!, de), sal).toString('base64url');

/**
 * Confere quem mandou. A assinatura é o HMAC-SHA256, com a senha de quem envia, de:
 *   "site-v1", o caminho, a hora, o número único e o SHA-256 do corpo, um por linha.
 * Assim ninguém no caminho muda o conteúdo, reaproveita o envio num outro endereço ou manda o mesmo de novo.
 */
export async function exigirAssinatura(b: Banco, c: Contexto, maximo: number, de: QuemEnvia = 'envio'): Promise<{ corpo: Uint8Array; enviadaEm: number }> {
  const hora = c.req.header('X-Site-Hora') ?? '';
  const numero = c.req.header('X-Site-Numero') ?? '';
  const assinatura = c.req.header('X-Site-Assinatura') ?? '';
  const sal = b.lerAjuste(ajustesDaChave(de).sal);
  if (!/^\d{13}$/.test(hora) || !/^[\w-]{16,64}$/.test(numero) || !/^[0-9a-f]{64}$/.test(assinatura) || !sal) {
    // sem ler o corpo a conexão pode cair antes de a resposta chegar, e a planilha fica sem saber o motivo
    await descartarCorpo(c.req.raw);
    throw new Recusa('assinatura');
  }
  const corpo = await lerCorpo(c.req.raw, maximo);
  const texto = ['site-v1', new URL(c.req.url).pathname, hora, numero, sha256(corpo).toString('hex')].join('\n');
  if (!iguais(assinatura, hmac(chaveDeEnvio(b, sal, de), texto).toString('hex'))) throw new Recusa('assinatura');

  const agora = b.agora();
  const enviadaEm = Number(hora);
  if (Math.abs(agora - enviadaEm) > FOLGA_DO_RELOGIO) throw new Recusa('data_fora');
  b.rodar('DELETE FROM numeros_usados WHERE ate <= ?', agora);
  if (b.um('SELECT 1 AS sim FROM numeros_usados WHERE numero = ?', numero)) throw new Recusa('repetida');
  b.rodar('INSERT INTO numeros_usados (numero, ate) VALUES (?, ?)', numero, enviadaEm + 2 * FOLGA_DO_RELOGIO);
  return { corpo, enviadaEm };
}

/** "Os meus dados são estes, você já tem?": a planilha pergunta antes de mandar tudo. */
export async function conferirEnvio(b: Banco, c: Contexto): Promise<Response> {
  const { corpo } = await exigirAssinatura(b, c, 1024);
  let versao: unknown;
  try {
    versao = (JSON.parse(new TextDecoder().decode(corpo)) as { versao?: unknown }).versao;
  } catch {
    versao = null;
  }
  if (typeof versao !== 'string' || !/^[0-9a-f]{64}$/.test(versao)) throw new Recusa('formato');
  const achada = b.um<LinhaDaRemessa>(`SELECT ${COLUNAS} FROM remessas WHERE versao = ? AND estado <> 'anterior'`, versao);
  b.gravarAjuste('ultimo_contato', String(b.agora()));
  let situacao = (achada?.estado ?? 'diferente') as RespostaDaConferencia['situacao'];
  if (achada && situacao === 'segurada' && reavaliar(b, achada)) situacao = 'atual';
  else if (situacao === 'atual') continuaIgual(b);
  naDescartada(b, situacao === 'descartada');
  const resposta: RespostaDaConferencia = { precisa: situacao === 'diferente', situacao };
  return c.json(resposta);
}

/** A planilha está parada numa versão que o administrador já não quis: nada novo entra até ela mudar, e não é um problema a avisar. */
const naDescartada = (b: Banco, sim: boolean): void => b.gravarAjuste('na_descartada', sim ? '1' : null);

function confirmarAtual(b: Banco): void {
  naDescartada(b, false);
  b.gravarAjuste('conferida_em', String(b.agora()));
  b.gravarAjuste('ultima_recusa', null);
}

/** A planilha está com o que está no ar. Se havia uma menor esperando a decisão, ela já não é o que a planilha tem. */
function continuaIgual(b: Banco): void {
  b.rodar("DELETE FROM remessas WHERE estado = 'segurada'");
  confirmarAtual(b);
}

/**
 * A planilha continua com a que foi segurada. O motivo pode ter acabado (a contagem mudou de jeito, e o que havia a mais na que está no
 * ar era sujeira): aí ela entra sozinha. A planilha não manda o conteúdo de novo, então tem que ser aqui.
 */
function reavaliar(b: Banco, segurada: LinhaDaRemessa): boolean {
  return b.transacao(() => {
    const contagem = contagemDe(b, segurada);
    const menores = oQueEncolheu(b, acharPorEstado(b, 'atual'), contagem);
    const outros = (JSON.parse(segurada.avisos) as AvisoDaRemessa[]).filter((a) => a.codigo !== 'menos_linhas' && a.codigo !== 'menos_celulas');
    const avisos = JSON.stringify([...menores, ...outros]);
    if (avisos !== segurada.avisos) b.rodar('UPDATE remessas SET avisos = ? WHERE id = ?', avisos, segurada.id);
    if (menores.length) return false;
    porNoAr(b, segurada.id);
    b.anotar('dados_entraram_sozinhos', { detalhe: soLinhas(contagem) });
    return true;
  });
}

/** A segurada passa a valer. */
function porNoAr(b: Banco, id: number): void {
  b.rodar("UPDATE remessas SET estado = 'anterior' WHERE estado = 'atual'");
  b.rodar("UPDATE remessas SET estado = 'atual' WHERE id = ?", id);
  apagarVelhas(b);
  confirmarAtual(b);
}

/** A remessa inteira: as três tabelas de uma vez, comprimidas. Ou entra tudo, ou nada muda. */
export async function receberEnvio(b: Banco, c: Contexto): Promise<Response> {
  const { corpo, enviadaEm } = await exigirAssinatura(b, c, MAXIMO_COMPRIMIDO);
  b.gravarAjuste('ultimo_contato', String(b.agora()));
  try {
    return c.json(guardarRemessa(b, corpo, enviadaEm));
  } catch (erro) {
    if (erro instanceof Recusa) {
      const { codigo, mais } = erro;
      const recusa: RespostaAdminDados['ultimaRecusa'] = {
        quando: b.agora(), codigo, ...(mais.tabela && { tabela: mais.tabela }), ...(mais.colunas && { colunas: mais.colunas }),
      };
      if (codigo !== 'muito_menor' && codigo !== 'velha') {
        // a planilha tenta de novo a cada poucos minutos: o mesmo problema entra no registro uma vez só
        const anterior = b.lerAjuste('ultima_recusa');
        const mesma = anterior !== null && (JSON.parse(anterior) as RespostaDeErro & { codigo: string }).codigo === codigo;
        b.gravarAjuste('ultima_recusa', JSON.stringify(recusa));
        if (!mesma) b.anotar('dados_recusados', { detalhe: { codigo, ...(mais.tabela && { tabela: mais.tabela }) } });
      }
    }
    throw erro;
  }
}

/** À parte, para o conteúdo aberto sair da memória antes de comparar: a comparação pode ter que abrir a que está no ar. */
function abrirEConferir(aberto: Uint8Array): { contagem: Contagem; avisos: AvisoDaRemessa[] } {
  let dado: unknown;
  try {
    dado = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(aberto));
  } catch {
    throw new Recusa('formato');
  }
  const conferida = conferirRemessa(dado);
  if (conferida.certa) return conferida;
  const { erro, ...mais } = conferida.recusa;
  throw new Recusa(erro, mais);
}

/** Sem "await": abre, confere, compara e grava de uma vez. */
function guardarRemessa(b: Banco, corpo: Uint8Array, enviadaEm: number): RespostaDoEnvio {
  let aberto: Buffer;
  try {
    aberto = gunzipSync(corpo, { maxOutputLength: MAXIMO_ABERTO });
  } catch (erro) {
    throw new Recusa((erro as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE' ? 'grande_demais' : 'formato');
  }
  const versao = sha256(aberto).toString('hex');
  const atual = acharPorEstado(b, 'atual');
  if (atual?.versao === versao) {
    continuaIgual(b);
    return { situacao: 'sem_mudanca', linhas: soLinhas(JSON.parse(atual.contagem) as Contagem) };
  }
  if (atual && enviadaEm < atual.enviada_em) throw new Recusa('velha');

  const conferida = abrirEConferir(aberto);
  const { contagem } = conferida;
  const menores = oQueEncolheu(b, atual, contagem);
  const avisos = [...menores, ...conferida.avisos];
  const remessa = { versao, enviadaEm, corpo, tamanhoAberto: aberto.byteLength, contagem, avisos };

  if (menores.length) {
    if (acharPorEstado(b, 'segurada')?.versao !== versao) {
      b.transacao(() => {
        b.rodar("DELETE FROM remessas WHERE estado IN ('segurada', 'descartada')");
        gravar(b, 'segurada', remessa);
        b.anotar('dados_segurados', { detalhe: { rounds: contagem.rounds.linhas, mapas: contagem.mapas.linhas, eventos: contagem.eventos.linhas } });
      });
    }
    throw new Recusa('muito_menor', { avisos: menores });
  }

  b.transacao(() => {
    b.rodar("DELETE FROM remessas WHERE estado IN ('segurada', 'descartada')");
    b.rodar("UPDATE remessas SET estado = 'anterior' WHERE estado = 'atual'");
    gravar(b, 'atual', remessa);
    apagarVelhas(b);
    confirmarAtual(b);
    // (as mudanças do dia a dia não entram no registro: seriam dezenas por dia, e a hora da última está no painel)
    if (!atual) b.anotar('dados_recebidos', { detalhe: { rounds: contagem.rounds.linhas, mapas: contagem.mapas.linhas, eventos: contagem.eventos.linhas } });
  });
  return { situacao: 'gravada', linhas: soLinhas(contagem) };
}

function gravar(
  b: Banco,
  estado: 'atual' | 'segurada',
  r: { versao: string; enviadaEm: number; corpo: Uint8Array; tamanhoAberto: number; contagem: Contagem; avisos: AvisoDaRemessa[] },
): void {
  const { id } = b.um<{ id: number }>(
    `INSERT INTO remessas (estado, versao, enviada_em, recebida_em, tamanho, tamanho_aberto, contagem, avisos)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    estado, r.versao, r.enviadaEm, b.agora(), r.corpo.byteLength, r.tamanhoAberto, escreverContagem(r.contagem), JSON.stringify(r.avisos),
  )!;
  for (let i = 0; i * PEDACO < r.corpo.byteLength; i++) {
    const pedaco = r.corpo.slice(i * PEDACO, (i + 1) * PEDACO);
    b.rodar('INSERT INTO pedacos (remessa_id, ordem, conteudo) VALUES (?, ?, ?)', id, i, pedaco.buffer);
  }
}

/** Ficam as 3 anteriores e a última de cada um dos 7 dias passados. */
function apagarVelhas(b: Banco): void {
  b.rodar(
    `DELETE FROM remessas WHERE estado = 'anterior'
       AND id NOT IN (SELECT id FROM remessas WHERE estado = 'anterior' ORDER BY id DESC LIMIT 3)
       AND id NOT IN (SELECT MAX(id) FROM remessas WHERE estado = 'anterior' AND recebida_em > ?1 GROUP BY CAST(recebida_em / ?2 AS INTEGER))`,
    b.agora() - 7 * DIA,
    DIA,
  );
}

const soLinhas = (contagem: Contagem): Record<NomeDaTabela, number> => ({
  mapas: contagem.mapas.linhas, rounds: contagem.rounds.linhas, eventos: contagem.eventos.linhas,
});

// ---------------------------------------------------------------- o que as pessoas leem

export function situacaoDosDados(b: Banco, c: Contexto): Response {
  const { papel } = quemOlha(b, c).pessoa;
  const atual = acharPorEstado(b, 'atual');
  const resposta: RespostaSituacaoDosDados = {
    versao: atual ? versaoDoCorte(atual.versao, corteDe(b, papel)) : null,
    recebidaEm: atual?.recebida_em ?? null,
    conferidaEm: numero(b.lerAjuste('conferida_em')),
    escondidos: escondidosDe(b, papel),
    agendaAte: agendaAte(b, papel),
    logos: versaoDasLogos(b, papel),
    ...(papel === 'admin' && {
      planilha: { contato: numero(b.lerAjuste('ultimo_contato')), segurada: acharPorEstado(b, 'segurada') !== null, descartada: b.lerAjuste('na_descartada') !== null },
    }),
  };
  return c.json(resposta);
}

/**
 * A remessa do jeito que veio (já comprimida), ou sem o que o tipo de conta da pessoa não vê: o que está escondido não sai daqui.
 * Com a versão que a pessoa já tem no "If-None-Match", só um 304.
 */
export function lerDados(b: Banco, c: Contexto): Response {
  const { papel } = quemOlha(b, c, { renovar: false }).pessoa;
  const atual = acharPorEstado(b, 'atual');
  if (!atual) throw new Recusa('sem_dados');
  const corte = corteDe(b, papel);
  const versao = versaoDoCorte(atual.versao, corte);
  const cabecalhos = new Headers(CABECALHOS_DOS_DADOS);
  cabecalhos.set('ETag', `"${versao}"`);
  cabecalhos.set('X-Recebida-Em', String(atual.recebida_em));
  const pedidas = (c.req.header('If-None-Match') ?? '').split(',').map((v) => v.trim().replace(/^W\//, ''));
  if (pedidas.includes(`"${versao}"`)) return new Response(null, { status: 304, headers: cabecalhos });

  const inteira = (): Uint8Array => conteudoDe(b, atual.id);
  const corpo = corte ? cortada(atual.versao, corte, inteira) : inteira();
  cabecalhos.set('Content-Type', 'application/json; charset=utf-8');
  cabecalhos.set('Content-Encoding', 'gzip');
  return new Response(corpo as BodyInit, { headers: cabecalhos, encodeBody: 'manual' });
}

const numero = (texto: string | null): number | null => (texto === null ? null : Number(texto));

// ---------------------------------------------------------------- o que o administrador vê e decide

function resumir(l: LinhaDaRemessa | null): ResumoDaRemessa | null {
  return l && {
    id: l.id, versao: l.versao, recebidaEm: l.recebida_em, tamanho: l.tamanho, tamanhoAberto: l.tamanho_aberto,
    linhas: soLinhas(JSON.parse(l.contagem) as Contagem), avisos: JSON.parse(l.avisos) as AvisoDaRemessa[],
  };
}

export function painelDosDados(b: Banco): RespostaAdminDados {
  const recusa = b.lerAjuste('ultima_recusa');
  const criadaEm = numero(b.lerAjuste('chave_envio_em'));
  return {
    atual: resumir(acharPorEstado(b, 'atual')),
    segurada: resumir(acharPorEstado(b, 'segurada')),
    descartada: b.lerAjuste('na_descartada') !== null,
    anteriores: b.todos<LinhaDaRemessa>(`SELECT ${COLUNAS} FROM remessas WHERE estado = 'anterior' ORDER BY id DESC`).map((l) => resumir(l)!),
    conferidaEm: numero(b.lerAjuste('ultimo_contato')),
    ultimaRecusa: recusa ? (JSON.parse(recusa) as RespostaAdminDados['ultimaRecusa']) : null,
    chave: { existe: criadaEm !== null, criadaEm },
  };
}

/** A senha que se cola na planilha, ou nos segredos do coletor. Gerar de novo desliga a anterior na hora. */
export function gerarChaveDeEnvio(b: Banco, c: Contexto, de: QuemEnvia = 'envio'): Response {
  const ajustes = ajustesDaChave(de);
  const sal = sortear();
  const criadaEm = b.agora();
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    b.gravarAjuste(ajustes.sal, sal);
    b.gravarAjuste(ajustes.em, String(criadaEm));
    b.gravarAjuste(ajustes.autor, quem.id);
    b.anotar(de === 'envio' ? 'gerou_chave_envio' : de === 'partidas' ? 'gerou_chave_partidas' : 'gerou_chave_stats', { quem: quem.nome, pais: pais(c) });
  });
  const resposta: RespostaChaveDeEnvio = { chave: chaveDeEnvio(b, sal, de), criadaEm };
  return c.json(resposta, 201);
}

/** O que fazer com a remessa que chegou muito menor. O id evita decidir sobre uma que acabou de ser trocada por outra. */
export function decidirSegurada(b: Banco, c: Contexto, id: number, usar: boolean): Response {
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    if (acharPorEstado(b, 'segurada')?.id !== id) throw new Recusa('estado_errado');
    if (usar) {
      porNoAr(b, id);
    } else {
      descartar(b, id);
    }
    b.anotar(usar ? 'dados_liberados' : 'dados_descartados', { quem: quem.nome, pais: pais(c) });
  });
  return c.json({ ok: true });
}

/** Guarda só o nome da versão: enquanto a planilha estiver com esse mesmo conteúdo, ele não volta sozinho. */
function descartar(b: Banco, id: number): void {
  b.rodar("DELETE FROM remessas WHERE estado = 'descartada' AND id <> ?", id);
  b.rodar("UPDATE remessas SET estado = 'descartada' WHERE id = ?", id);
  b.rodar('DELETE FROM pedacos WHERE remessa_id = ?', id);
  naDescartada(b, true);
}

/** Volta para uma versão anterior. A que estava no ar é descartada: só entra de novo se a planilha mudar. */
export function voltarPara(b: Banco, c: Contexto, id: number): Response {
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const escolhida = b.um<{ estado: string }>('SELECT estado FROM remessas WHERE id = ?', id);
    if (escolhida?.estado !== 'anterior') throw new Recusa(escolhida ? 'estado_errado' : 'nao_existe');
    const atual = acharPorEstado(b, 'atual');
    if (atual) descartar(b, atual.id);
    b.rodar("UPDATE remessas SET estado = 'atual' WHERE id = ?", id);
    b.anotar('dados_voltaram', { quem: quem.nome, pais: pais(c) });
  });
  return c.json({ ok: true });
}

