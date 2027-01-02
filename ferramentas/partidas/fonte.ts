/**
 * Os pedidos à fonte: um de cada vez, com pausa entre eles, dizendo que é um robô. Resposta 429 ou 5xx espera cada vez mais e tenta de
 * novo; 401 e 403 param na hora. Não há nada aqui para passar por cima de bloqueio ou de CAPTCHA, e nunca vai haver: se a fonte fechar
 * a porta, a sincronização para e avisa.
 */
import type { MarcaDaPagina } from '../../shared/partidas.ts';
import { Parada } from './falha.ts';

export interface Ajustes {
  /** "https://exemplo", sem nada depois. */
  endereco: string;
  agente: string;
  /** Milissegundos entre um pedido e o seguinte. */
  pausa: number;
  /** Quantas vezes o mesmo pedido é feito, contando a primeira. */
  tentativas?: number;
  prazo?: number;
  buscar?: typeof fetch;
  esperar?: (ms: number) => Promise<void>;
  anotar?: (linha: string) => void;
}
export interface Imagem {
  /** null = não mudou (304). */
  bytes: Uint8Array | null;
  marca: MarcaDaPagina | null;
}
export interface Pagina {
  /** null = a fonte disse que não mudou (304). */
  html: string | null;
  marca: MarcaDaPagina | null;
}

const ESPERA_MAXIMA = 120_000;
/** A maior página de hoje tem uns 2,5 MB. */
const MAXIMO = 40 * 1024 * 1024;
/** A maior logo de hoje tem 1,3 MB. */
const MAXIMO_DA_IMAGEM = 3 * 1024 * 1024;

export class Fonte {
  /** Quantas respostas de cada código HTTP vieram, para o resumo. */
  readonly codigos = new Map<string, number>();
  pausa: number;
  private ultimo = 0;
  private readonly a: Required<Omit<Ajustes, 'pausa'>>;

  constructor(ajustes: Ajustes) {
    this.pausa = ajustes.pausa;
    this.a = { tentativas: 5, prazo: 60_000, buscar: fetch, esperar: (ms) => new Promise((pronto) => setTimeout(pronto, ms)), anotar: () => undefined, ...ajustes };
  }

  /** `nome` é o que aparece no registro, no lugar do endereço. */
  async pedir(caminho: string, nome: string, marca: MarcaDaPagina | null = null): Promise<Pagina> {
    const { corpo, marca: nova } = await this.buscar(caminho, nome, marca, 'text/html', MAXIMO);
    return { html: corpo && new TextDecoder().decode(corpo), marca: nova };
  }

  /** Uma imagem da própria fonte: caminho de fora, desvio, outro tipo de arquivo ou arquivo grande demais não servem. */
  async pedirImagem(caminho: string, nome: string, marca: MarcaDaPagina | null = null): Promise<Imagem> {
    const { corpo, marca: nova } = await this.buscar(caminho, nome, marca, 'image/*', MAXIMO_DA_IMAGEM);
    return { bytes: corpo, marca: nova };
  }

  private async buscar(caminho: string, nome: string, marca: MarcaDaPagina | null, tipo: 'text/html' | 'image/*', maximo: number): Promise<{ corpo: Uint8Array | null; marca: MarcaDaPagina | null }> {
    const url = new URL(caminho, this.a.endereco);
    if (url.origin !== new URL(this.a.endereco).origin) throw new Parada('http', `"${nome}" não mora na fonte: não pedi`);
    for (let vez = 1; ; vez++) {
      await this.respirar();
      const resposta = await this.tentar(url, marca, tipo);
      this.ultimo = Date.now();
      const codigo = typeof resposta === 'string' ? resposta : String(resposta.status);
      this.codigos.set(codigo, (this.codigos.get(codigo) ?? 0) + 1);
      this.a.anotar(`${nome}: ${codigo}`);

      if (typeof resposta !== 'string') {
        const { status } = resposta;
        if (status === 304 && marca) return { corpo: null, marca };
        if (status === 200) {
          if (tipo === 'image/*' && !/^image\//i.test(resposta.headers.get('Content-Type') ?? '')) {
            await resposta.body?.cancel().catch(() => undefined);
            throw new Parada('formato', `"${nome}" não é uma imagem`);
          }
          const corpo = await ler(resposta, maximo);
          if (corpo === 'grande') throw new Parada('formato', `"${nome}" é grande demais`);
          if (corpo !== null) return { corpo, marca: marcaDe(resposta) };
        } else {
          await resposta.body?.cancel().catch(() => undefined);
          if (status === 401 || status === 403) throw new Parada('negado', `a fonte recusou o acesso (${status}): parei na hora, sem insistir`, status);
          if (status !== 429 && status < 500) throw new Parada('http', `a fonte respondeu ${status} em "${nome}"`, status);
        }
        if (vez >= this.a.tentativas) throw new Parada(status === 200 ? 'rede' : 'http', `"${nome}" não veio depois de ${vez} tentativas (última resposta: ${status})`, status === 200 ? null : status);
        const pedida = resposta.headers.get('Retry-After');
        if (segundosDe(pedida) * 1000 > ESPERA_MAXIMA) throw new Parada('http', `a fonte pediu para voltar mais tarde (${status}) em "${nome}"`, status, true);
        await this.a.esperar(esperaDe(vez, pedida));
        continue;
      }
      if (vez >= this.a.tentativas) throw new Parada('rede', `a fonte não respondeu em "${nome}" depois de ${vez} tentativas`);
      await this.a.esperar(esperaDe(vez, null));
    }
  }

  private async respirar(): Promise<void> {
    const falta = this.ultimo + this.pausa - Date.now();
    if (this.ultimo > 0 && falta > 0) await this.a.esperar(falta);
  }

  private async tentar(url: URL, marca: MarcaDaPagina | null, tipo: string): Promise<Response | 'sem resposta'> {
    try {
      return await this.a.buscar(url.href, {
        // um desvio levaria o pedido para outro lugar: quem roda acerta o endereço, e não o coletor
        redirect: 'manual',
        signal: AbortSignal.timeout(this.a.prazo),
        headers: {
          'User-Agent': this.a.agente,
          Accept: tipo,
          ...(marca?.etag && { 'If-None-Match': marca.etag }),
          ...(marca?.modificada && { 'If-Modified-Since': marca.modificada }),
        },
      });
    } catch {
      // (a mensagem do erro traz o endereço: ela não vai para o registro)
      return 'sem resposta';
    }
  }
}

/** O corpo, pedaço a pedaço, sem passar do limite. null = cortado no meio. */
async function ler(resposta: Response, maximo: number): Promise<Uint8Array | 'grande' | null> {
  const pedacos: Uint8Array[] = [];
  let tamanho = 0;
  try {
    for await (const pedaco of (resposta.body ?? []) as AsyncIterable<Uint8Array>) {
      tamanho += pedaco.length;
      // (sair do laço cancela o resto do download)
      if (tamanho > maximo) return 'grande';
      pedacos.push(pedaco);
    }
  } catch {
    return null;
  }
  return Buffer.concat(pedacos);
}

function marcaDe({ headers }: Response): MarcaDaPagina | null {
  const [etag, modificada] = [headers.get('ETag'), headers.get('Last-Modified')].map((v) => (v && v.length <= 200 ? v : null));
  return etag || modificada ? { ...(etag && { etag }), ...(modificada && { modificada }) } : null;
}

/** O Retry-After vem em segundos ou como data. 0 = não veio. */
function segundosDe(pedida: string | null): number {
  const segundos = pedida === null ? 0 : /^\d+$/.test(pedida) ? Number(pedida) : (Date.parse(pedida) - Date.now()) / 1000;
  return Number.isFinite(segundos) ? segundos : 0;
}

/** 2 s, 4 s, 8 s... ou o que a fonte pedir, até 2 minutos (se ela pedir mais, a rodada para). */
function esperaDe(vez: number, pedida: string | null): number {
  return Math.min(ESPERA_MAXIMA, Math.max(segundosDe(pedida) * 1000, 1000 * 2 ** vez));
}
