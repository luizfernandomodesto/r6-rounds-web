import { CODIGOS_DE_ERRO, type CodigoDeErro, type PapelDoPedido, type RespostaDeErro, VER_COMO } from '../../../shared/contrato';
import { ERROS } from '../../../shared/mensagens';
import { comum } from '../textos/comum';
import { type Lingua, preencher } from '../textos/tipos';
import { vendoComo } from './verComo';

/** 'rede' = o pedido nem chegou ao servidor (sem internet, servidor parado). */
export type Codigo = CodigoDeErro | 'rede';

export class ErroDaApi extends Error {
  readonly codigo: Codigo;
  readonly status: number;
  readonly mais: Omit<RespostaDeErro, 'erro'>;

  constructor(codigo: Codigo, status = 0, mais: Omit<RespostaDeErro, 'erro'> = {}) {
    super(codigo);
    this.codigo = codigo;
    this.status = status;
    this.mais = mais;
  }
}

const ehCodigo = (texto: unknown): texto is CodigoDeErro => typeof texto === 'string' && texto in CODIGOS_DE_ERRO;

/** Qualquer coisa que deu errado vira um ErroDaApi; o que não é conhecido vira "interno". */
export function comoErro(erro: unknown): ErroDaApi {
  return erro instanceof ErroDaApi ? erro : new ErroDaApi('interno');
}

/** O texto de um erro para mostrar na tela. Nunca o código cru. */
export function textoDoErro(erro: ErroDaApi, lingua: Lingua): string {
  if (erro.codigo === 'rede') return comum.semRede[lingua];
  const texto = ERROS[erro.codigo][lingua];
  // "... de outro time." vira "... de outro time: Packer."
  if (erro.mais.time) return texto.replace(/\.$/, `: ${erro.mais.time}.`);
  const espera = erro.mais.espera;
  if (erro.codigo !== 'muitas_tentativas' || espera === undefined) return texto;
  // "Muitas tentativas. Espere um pouco e tente de novo." vira a primeira frase mais o tempo que falta
  const comeco = texto.slice(0, texto.indexOf('.') + 1);
  const quanto = espera >= 90 ? preencher(comum.esperaMinutos[lingua], { n: Math.ceil(espera / 60) }) : preencher(comum.esperaSegundos[lingua], { n: Math.max(1, Math.ceil(espera)) });
  return `${comeco} ${quanto}`;
}

type Ouvinte = () => void;
let aoPerderSessao: Ouvinte = () => undefined;

/** Quem cuida da sessão avisa aqui o que fazer quando o servidor responde que a pessoa não está mais dentro. */
export function ouvirSessaoPerdida(ouvinte: Ouvinte): () => void {
  aoPerderSessao = ouvinte;
  return () => {
    if (aoPerderSessao === ouvinte) aoPerderSessao = () => undefined;
  };
}

export interface Opcoes {
  /** Com corpo, o pedido é POST. Passe {} para um POST sem campos. */
  corpo?: object;
  cabecalhos?: Record<string, string>;
  /** Um pedaço de arquivo, no lugar do corpo em JSON. */
  binario?: Blob;
  /** Quantos bytes do pedaço já saíram daqui, enquanto ele sobe. */
  aoSubir?: (bytes: number) => void;
  /** Para desistir do pedido no meio. */
  sinal?: AbortSignal;
  /** true = um 401 aqui é esperado (a primeira olhada, a tela de entrar): não derruba a sessão. */
  quieto?: boolean;
  /** Ver o site como outro tipo de conta (só o administrador). Sem isto, vai o que ele já escolheu. */
  como?: PapelDoPedido | null;
}

/** Manda um pedaço de arquivo. O fetch não diz quanto do corpo já saiu; só o XMLHttpRequest diz. */
const mandarContando = (caminho: string, binario: Blob, { cabecalhos, sinal, aoSubir }: { cabecalhos: Record<string, string>; sinal: AbortSignal | undefined; aoSubir: (bytes: number) => void }): Promise<Response> =>
  new Promise((pronto, falhou) => {
    const pedido = new XMLHttpRequest();
    const caiu = () => falhou(new Error('rede'));
    pedido.open('POST', caminho);
    for (const [nome, valor] of Object.entries(cabecalhos)) pedido.setRequestHeader(nome, valor);
    pedido.upload.onprogress = (e) => aoSubir(e.loaded);
    pedido.onload = () => pronto(new Response(pedido.responseText, { status: pedido.status }));
    pedido.onerror = caiu;
    pedido.onabort = caiu;
    if (sinal?.aborted) return caiu();
    sinal?.addEventListener('abort', () => pedido.abort());
    pedido.send(binario);
  });

/** Um pedido ao servidor, sem ler o corpo: para quem precisa dos cabeçalhos. Erro vira ErroDaApi. */
export async function buscar(caminho: string, { corpo, binario, aoSubir = () => undefined, sinal, cabecalhos = {}, quieto = false, como = vendoComo() }: Opcoes = {}): Promise<Response> {
  let resposta: Response;
  const deTodos = { Accept: 'application/json', ...(como && { [VER_COMO]: como }) };
  try {
    resposta = binario
      ? await mandarContando(caminho, binario, { cabecalhos: { ...deTodos, 'Content-Type': 'application/octet-stream', ...cabecalhos }, sinal, aoSubir })
      : await fetch(caminho, {
          method: corpo ? 'POST' : 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { ...deTodos, ...(corpo && { 'Content-Type': 'application/json' }), ...cabecalhos },
          ...(corpo && { body: JSON.stringify(corpo) }),
          ...(sinal && { signal: sinal }),
        });
  } catch {
    throw new ErroDaApi('rede');
  }
  if (resposta.ok || resposta.status === 304) return resposta;
  let recusa: Partial<RespostaDeErro> = {};
  try {
    recusa = (await resposta.json()) as Partial<RespostaDeErro>;
  } catch {
    // resposta que não é do nosso servidor (queda da hospedagem, por exemplo)
  }
  const { erro, ...mais } = recusa;
  const codigo: Codigo = ehCodigo(erro) ? erro : resposta.status === 401 ? 'sem_sessao' : 'interno';
  if (codigo === 'sem_sessao' && !quieto) aoPerderSessao();
  throw new ErroDaApi(codigo, resposta.status, mais);
}

export async function pedir<T>(caminho: string, opcoes: Opcoes = {}): Promise<T> {
  const resposta = await buscar(caminho, opcoes);
  try {
    return (await resposta.json()) as T;
  } catch {
    throw new ErroDaApi('interno', resposta.status);
  }
}
