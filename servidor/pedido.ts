import type { Context } from 'hono';
import { CODIGOS_DE_ERRO, type CodigoDeErro, type RespostaDeErro } from '../shared/contrato';
import type { Ambiente } from './ambiente';
import { chaveDe, hmac, juntar } from './cripto';
import { redeIpv6 } from './origem';

export type Contexto = Context<{ Bindings: Ambiente }>;

/** Um "não" com código. Quem lança isto está respondendo ao pedido; o texto fica por conta da tela. */
export class Recusa extends Error {
  constructor(
    readonly codigo: CodigoDeErro,
    readonly mais: Omit<RespostaDeErro, 'erro'> = {},
  ) {
    super(codigo);
  }

  resposta(): Response {
    const cabecalhos = new Headers(CABECALHOS_DOS_DADOS);
    cabecalhos.set('Content-Type', 'application/json; charset=utf-8');
    if (this.mais.espera !== undefined) cabecalhos.set('Retry-After', String(this.mais.espera));
    const corpo: RespostaDeErro = { erro: this.codigo, ...this.mais };
    return new Response(JSON.stringify(corpo), { status: CODIGOS_DE_ERRO[this.codigo], headers: cabecalhos });
  }
}

/** Vão em toda resposta de /api/. (Os das telas estão em telas/public/_headers.) */
export const CABECALHOS_DOS_DADOS: Record<string, string> = {
  'Cache-Control': 'no-store, no-transform',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};

/** De um corpo grande demais, até quanto é lido (e jogado fora) antes de desistir e cortar a conexão. */
const MAXIMO_DESCARTADO = 8 * 1024 * 1024;

/**
 * Lê o corpo até o máximo combinado; o que passar disso é lido mas não é guardado. Responder com o corpo pela metade
 * derruba a conexão, e quem mandou pode ficar sem saber o motivo da recusa.
 */
export const lerCorpo = (pedido: Request, maximo: number): Promise<Uint8Array> =>
  lerFluxo(pedido.body as ReadableStream<Uint8Array> | null, maximo, { grande: Number(pedido.headers.get('Content-Length') ?? 0) > maximo });

/** `grande`: já se sabe que passa do máximo. `sinal`: para de ler no meio, e o que veio até ali volta incompleto. */
export async function lerFluxo(fluxo: ReadableStream<Uint8Array> | null, maximo: number, { grande = false, sinal }: { grande?: boolean; sinal?: AbortSignal } = {}): Promise<Uint8Array> {
  const pedacos: Uint8Array[] = [];
  let total = 0;
  const leitor = fluxo?.getReader();
  sinal?.addEventListener('abort', () => void leitor?.cancel().catch(() => undefined));
  while (leitor) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    grande ||= total > maximo;
    if (!grande) pedacos.push(value);
    else if (total > MAXIMO_DESCARTADO) {
      await leitor.cancel();
      break;
    }
  }
  if (grande) throw new Recusa('grande_demais');
  return juntar(pedacos);
}

/** Recusa que não depende do corpo: ele é lido e jogado fora antes de responder. */
export async function descartarCorpo(pedido: Request): Promise<void> {
  await lerCorpo(pedido, 0).catch(() => undefined);
}

const MAXIMO_DO_FORMULARIO = 4096;

/**
 * Um formulário: só textos, só os campos esperados, cada um até "maximo" letras. `seFaltar` é o que vale para um campo novo
 * que uma página aberta antes dele existir ainda não manda.
 */
export async function lerCampos<N extends string>(c: Contexto, campos: Record<N, number>, seFaltar: Partial<Record<N, string>> = {}): Promise<Record<N, string>> {
  if (!/^application\/json(;|$)/i.test(c.req.header('Content-Type') ?? '')) throw new Recusa('pedido_invalido');
  const corpo = await lerCorpo(c.req.raw, MAXIMO_DO_FORMULARIO);
  let dado: unknown;
  try {
    dado = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(corpo));
  } catch {
    throw new Recusa('pedido_invalido');
  }
  if (typeof dado !== 'object' || dado === null || Array.isArray(dado)) throw new Recusa('pedido_invalido');
  const lido = {} as Record<N, string>;
  for (const campo of Object.keys(campos) as N[]) {
    const veio = (dado as Record<string, unknown>)[campo];
    const valor = veio === undefined ? seFaltar[campo] : veio;
    if (typeof valor !== 'string' || valor.length === 0 || valor.length > campos[campo]) throw new Recusa('campo_invalido', { campo });
    lido[campo] = valor;
  }
  return lido;
}

/** O endereço de quem pede, embaralhado com o segredo: serve para contar tentativas, não para saber de onde a pessoa é. */
export function origemEmbaralhada(c: Contexto): string {
  const ip = c.req.header('CF-Connecting-IP') ?? 'local';
  // no IPv6 uma casa inteira tem milhões de endereços: conta a rede (/64), não o aparelho
  const rede = ip.includes(':') ? redeIpv6(ip) : ip;
  return hmac(chaveDe(c.env.SEGREDO ?? '', 'ip'), rede).subarray(0, 12).toString('base64url');
}

export function pais(c: Contexto): string | null {
  const sigla = c.req.header('CF-IPCountry') ?? '';
  return /^[A-Z]{2}$/.test(sigla) && sigla !== 'XX' ? sigla : null;
}

