/** O anexo de um goal, do arquivo escolhido até o servidor: conferir, diminuir a imagem e mandar em pedaços. */
import { formatoDoArquivo, MAXIMO_DO_ANEXO, MAXIMO_DO_NOME_DO_ANEXO, type RespostaDoAnexo, type TipoDeAnexo } from '../../../../shared/goals';
import { comoErro, pedir } from '../../nucleo/api';
import { ladoQueCobre, medidasQueCabem } from './contas';

/** O maior lado de uma imagem no site: um print inteiro ainda se lê, e o celular abre rápido. */
const MAIOR_LADO = 2400;
/** A miniatura mostrada na janela enquanto o arquivo sobe: a caixa dela (92 x 58) numa tela de três pontos por pixel. */
const PREVIA = { largura: 276, altura: 174 };

/** O arquivo não serve, e nem chega a ser enviado. */
export class ArquivoRecusado extends Error {
  readonly motivo: 'tipo' | 'tamanho';
  /** O tipo do arquivo grande demais, para dizer o limite dele. */
  readonly tipo: TipoDeAnexo | null;

  constructor(motivo: 'tipo' | 'tamanho', tipo: TipoDeAnexo | null = null) {
    super(motivo);
    this.motivo = motivo;
    this.tipo = tipo;
  }
}

export interface ArquivoPronto {
  corpo: Blob;
  tipo: TipoDeAnexo;
  nome: string;
  /** A imagem pequena, como "data:"; null no vídeo e no PDF. */
  previa: string | null;
}

/** O nome que a pessoa deu, no tamanho que o servidor guarda. Ao salvar o arquivo, o servidor acerta a extensão com o que ele virou. */
export function nomeDoAnexo(nome: string): string {
  const limpo = nome.trim() || 'file';
  const ponto = limpo.lastIndexOf('.');
  const base = ponto > 0 ? limpo.slice(0, ponto) : limpo;
  const fim = ponto > 0 ? limpo.slice(ponto) : '';
  return base.slice(0, MAXIMO_DO_NOME_DO_ANEXO - fim.length).trimEnd() + fim;
}

const emBlob = (quadro: HTMLCanvasElement, formato: string, qualidade: number): Promise<Blob | null> => new Promise((pronto) => quadro.toBlob(pronto, formato, qualidade));

function desenhar(imagem: ImageBitmap, maiorLado: number, fundo?: string): HTMLCanvasElement {
  const { largura, altura } = medidasQueCabem(imagem.width, imagem.height, maiorLado);
  const quadro = document.createElement('canvas');
  quadro.width = largura;
  quadro.height = altura;
  const lapis = quadro.getContext('2d');
  if (!lapis) throw new ArquivoRecusado('tipo');
  if (fundo) {
    lapis.fillStyle = fundo;
    lapis.fillRect(0, 0, largura, altura);
  }
  lapis.imageSmoothingQuality = 'high';
  lapis.drawImage(imagem, 0, 0, largura, altura);
  return quadro;
}

/**
 * Desenha a imagem de novo, no tamanho do site: o arquivo fica pequeno e perde o que vinha escondido nele (o lugar da foto, o
 * aparelho). WebP; JPEG no navegador que não sabe gravar WebP. O GIF vai como está, para não parar de mexer.
 */
async function prepararImagem(arquivo: File, ehGif: boolean): Promise<Pick<ArquivoPronto, 'corpo' | 'previa'>> {
  let imagem: ImageBitmap;
  try {
    imagem = await createImageBitmap(arquivo);
  } catch {
    throw new ArquivoRecusado('tipo');
  }
  try {
    const previa = desenhar(imagem, ladoQueCobre(imagem.width, imagem.height, PREVIA)).toDataURL('image/webp', 0.8);
    if (ehGif) return { corpo: arquivo, previa };
    const webp = await emBlob(desenhar(imagem, MAIOR_LADO), 'image/webp', 0.86);
    if (webp?.type === 'image/webp') return { corpo: webp, previa };
    // o JPEG não tem fundo transparente
    const jpeg = await emBlob(desenhar(imagem, MAIOR_LADO, '#fff'), 'image/jpeg', 0.88);
    if (!jpeg) throw new ArquivoRecusado('tipo');
    return { corpo: jpeg, previa };
  } finally {
    imagem.close();
  }
}

/** Confere o tipo (pelos primeiros bytes, como o servidor) e o tamanho, e deixa a imagem no tamanho certo. */
export async function prepararArquivo(arquivo: File): Promise<ArquivoPronto> {
  const comeco = new Uint8Array(await arquivo.slice(0, 32).arrayBuffer());
  const formato = formatoDoArquivo(comeco);
  // foto de um formato que o site não guarda, mas que este navegador abre: vira WebP ou JPEG
  const tipo = formato?.tipo ?? (arquivo.type.startsWith('image/') ? 'imagem' : null);
  if (!tipo) throw new ArquivoRecusado('tipo');
  const pronto = tipo === 'imagem' ? await prepararImagem(arquivo, formato?.formato === 'image/gif') : { corpo: arquivo, previa: null };
  if (pronto.corpo.size > MAXIMO_DO_ANEXO[tipo]) throw new ArquivoRecusado('tamanho', tipo);
  return { ...pronto, tipo, nome: nomeDoAnexo(arquivo.name) };
}

/** Quanto esperar antes de mandar de novo o pedaço que falhou, em ms: uma queda curta da internet não perde o envio. */
const DE_NOVO = [800, 2500, 6000, 12_000] as const;

const esperar = (ms: number, sinal: AbortSignal): Promise<void> =>
  new Promise((pronto) => {
    const relogio = window.setTimeout(pronto, ms);
    sinal.addEventListener('abort', () => {
      window.clearTimeout(relogio);
      pronto();
    });
  });

async function mandarPedaco(caminho: string, binario: Blob, sinal: AbortSignal, aoSubir: (bytes: number) => void): Promise<void> {
  for (let vez = 0; ; vez++) {
    try {
      await pedir(caminho, { binario, sinal, aoSubir });
      return;
    } catch (e) {
      const erro = comoErro(e);
      const passa = erro.codigo === 'rede' || erro.status >= 500 || erro.codigo === 'muitas_tentativas';
      const espera = DE_NOVO[vez];
      if (sinal.aborted || !passa || espera === undefined || erro.codigo === 'sem_espaco') throw erro;
      await esperar(Math.max(espera, Math.min(60, erro.mais.espera ?? 0) * 1000), sinal);
      if (sinal.aborted) throw erro;
    }
  }
}

/** Manda o arquivo inteiro, um pedaço por vez, e diz o id dele. `aoAndar` recebe a parte que já foi, de 0 a 1. */
export async function enviarArquivo({ corpo, nome }: Pick<ArquivoPronto, 'corpo' | 'nome'>, sinal: AbortSignal, aoAndar: (parte: number) => void): Promise<string> {
  const { id, pedaco } = await pedir<RespostaDoAnexo>('/api/goals/anexos', { corpo: { nome, tamanho: String(corpo.size) }, sinal });
  try {
    for (let n = 0; n * pedaco < corpo.size; n++) {
      await mandarPedaco(`/api/goals/anexos/${id}/pedacos/${n}`, corpo.slice(n * pedaco, (n + 1) * pedaco), sinal, (bytes) => aoAndar(Math.min(1, (n * pedaco + bytes) / corpo.size)));
    }
  } catch (e) {
    desistirDoAnexo(id);
    throw e;
  }
  return id;
}

/** Um anexo que não vai para goal nenhum. Se não der para avisar, o servidor limpa sozinho depois de um tempo. */
export function desistirDoAnexo(id: string): void {
  pedir(`/api/goals/anexos/${id}/apagar`, { corpo: {} }).catch(() => undefined);
}

export const enderecoDoAnexo = (id: string): string => `/api/goals/anexos/${id}`;
