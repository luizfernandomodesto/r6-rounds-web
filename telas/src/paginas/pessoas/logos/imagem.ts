/**
 * A imagem escolhida, pronta para virar logo: apara a sobra transparente, encolhe para o quadro das outras logos e escreve em WebP. Tudo
 * no navegador; o servidor confere o resultado de novo. As regras de segurança do site não deixam mostrar um "blob:", então a imagem
 * anda como "data:".
 */
import { MAXIMO_DA_LOGO, QUADRO_DA_LOGO } from '../../../../../shared/times';
import { fundoChapado, oQueAparece, semFundo } from './pontos';

/** Os tipos que a janela de escolher arquivo mostra. */
export const ACEITOS = 'image/png,image/jpeg,image/webp,image/svg+xml';
/** Uma foto de celular cabe; o que passa disso não é uma logo. */
const MAXIMO_DO_ARQUIVO = 20 * 1024 * 1024;
/** O lado maior em que as contas são feitas: bem mais que o quadro, e leve no celular. */
const LADO_DE_TRABALHO = 1200;
/** Menor que isto (metade do quadro), a logo fica borrada nas telas boas. */
const BOA = { largura: QUADRO_DA_LOGO.largura / 2, altura: QUADRO_DA_LOGO.altura / 2 };

export type MotivoDaRecusa = 'tipo' | 'tamanho' | 'estragada' | 'vazia';
export class ImagemRecusada extends Error {
  readonly motivo: MotivoDaRecusa;
  constructor(motivo: MotivoDaRecusa) {
    super(motivo);
    this.motivo = motivo;
  }
}

export interface ImagemPronta {
  /** "data:...": o que é mostrado e o que é enviado. */
  comFundo: string;
  /** null = não tem fundo de uma cor só, ou tirá-lo estragaria. */
  semFundo: string | null;
  pequena: boolean;
}

/** O tipo pelos primeiros bytes: o nome do arquivo pode mentir. */
async function tipoDe(arquivo: Blob): Promise<'foto' | 'svg' | null> {
  const b = new Uint8Array(await arquivo.slice(0, 12).arrayBuffer());
  const letras = String.fromCharCode(...b);
  if (letras.startsWith('\x89PNG') || letras.startsWith('\xff\xd8\xff') || (letras.startsWith('RIFF') && letras.endsWith('WEBP'))) return 'foto';
  return /<svg[\s>]/i.test(await arquivo.slice(0, 4096).text()) ? 'svg' : null;
}

function emTela(largura: number, altura: number, desenhar: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(largura));
  tela.height = Math.max(1, Math.round(altura));
  const c = tela.getContext('2d', { willReadFrequently: true });
  if (!c) throw new ImagemRecusada('estragada');
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  desenhar(c);
  return tela;
}

/** Um SVG vira imagem dentro de um <img>, onde programa nenhum roda e nada de fora é pedido. */
async function abrirSvg(arquivo: Blob): Promise<HTMLCanvasElement> {
  const documento = new DOMParser().parseFromString(await arquivo.text(), 'image/svg+xml');
  const raiz = documento.documentElement;
  if (raiz.localName !== 'svg') throw new ImagemRecusada('estragada');
  // sem tamanho escrito, cada navegador inventa um: vale a proporção do desenho
  const medida = (nome: string): number => (/^\s*[\d.]+(px)?\s*$/.test(raiz.getAttribute(nome) ?? '') ? parseFloat(raiz.getAttribute(nome)!) : 0);
  const [, , vx = 0, vy = 0] = (raiz.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  const [largura, altura] = vx > 0 && vy > 0 ? [vx, vy] : [medida('width') || 300, medida('height') || 150];
  if (!(vx > 0 && vy > 0)) raiz.setAttribute('viewBox', `0 0 ${largura} ${altura}`);
  const escala = LADO_DE_TRABALHO / Math.max(largura, altura);
  raiz.setAttribute('width', String(largura * escala));
  raiz.setAttribute('height', String(altura * escala));
  const imagem = new Image();
  imagem.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(documento))}`;
  await imagem.decode();
  return emTela(largura * escala, altura * escala, (c) => c.drawImage(imagem, 0, 0, c.canvas.width, c.canvas.height));
}

async function abrirFoto(arquivo: Blob): Promise<HTMLCanvasElement> {
  const foto = await createImageBitmap(arquivo);
  const escala = Math.min(1, LADO_DE_TRABALHO / Math.max(foto.width, foto.height));
  const tela = emTela(foto.width * escala, foto.height * escala, (c) => c.drawImage(foto, 0, 0, c.canvas.width, c.canvas.height));
  foto.close();
  return tela;
}

const lerPontos = (tela: HTMLCanvasElement): ImageData => tela.getContext('2d')!.getImageData(0, 0, tela.width, tela.height);

const emBlob = (tela: HTMLCanvasElement, tipo: string): Promise<Blob | null> => new Promise((pronto) => tela.toBlob(pronto, tipo, 0.92));

const emData = (blob: Blob): Promise<string> =>
  new Promise((pronto, falhou) => {
    const leitor = new FileReader();
    leitor.onload = () => pronto(leitor.result as string);
    leitor.onerror = () => falhou(new ImagemRecusada('estragada'));
    leitor.readAsDataURL(blob);
  });

interface Acabada {
  imagem: string;
  pequena: boolean;
}

/** Aparada e no tamanho das outras; a pequena não é esticada. */
async function acabar(tela: HTMLCanvasElement, pontos: ImageData): Promise<Acabada> {
  const caixa = oQueAparece(pontos);
  if (!caixa) throw new ImagemRecusada('vazia');
  const escala = Math.min(1, QUADRO_DA_LOGO.largura / caixa.largura, QUADRO_DA_LOGO.altura / caixa.altura);
  let atual = emTela(caixa.largura, caixa.altura, (c) => c.drawImage(tela, -caixa.x, -caixa.y));
  const [largura, altura] = [Math.max(1, Math.round(caixa.largura * escala)), Math.max(1, Math.round(caixa.altura * escala))];
  // de metade em metade: num passo só, alguns navegadores pulam pontos e a linha fina some
  while (atual.width > largura * 2 && atual.height > altura * 2) {
    const antes = atual;
    atual = emTela(antes.width / 2, antes.height / 2, (c) => c.drawImage(antes, 0, 0, c.canvas.width, c.canvas.height));
  }
  const pronta = emTela(largura, altura, (c) => c.drawImage(atual, 0, 0, largura, altura));
  // o Safari não escreve WebP e devolve PNG no lugar: o servidor aceita os dois
  const blob = await emBlob(pronta, 'image/webp');
  if (!blob || blob.size > MAXIMO_DA_LOGO) throw new ImagemRecusada('estragada');
  return { imagem: await emData(blob), pequena: caixa.largura < BOA.largura && caixa.altura < BOA.altura };
}

/** `ImagemRecusada`, com o motivo, se não servir. */
export async function preparar(arquivo: Blob): Promise<ImagemPronta> {
  if (arquivo.size > MAXIMO_DO_ARQUIVO) throw new ImagemRecusada('tamanho');
  const tipo = await tipoDe(arquivo);
  if (!tipo) throw new ImagemRecusada('tipo');
  try {
    const tela = await (tipo === 'svg' ? abrirSvg(arquivo) : abrirFoto(arquivo));
    const pontos = lerPontos(tela);
    const inteira = await acabar(tela, pontos);
    const cor = fundoChapado(pontos);
    const limpos = cor && semFundo(pontos, cor);
    let limpa: Acabada | null = null;
    if (limpos) {
      const novos = new ImageData(limpos, pontos.width, pontos.height);
      limpa = await acabar(emTela(pontos.width, pontos.height, (c) => c.putImageData(novos, 0, 0)), novos);
    }
    return { comFundo: inteira.imagem, semFundo: limpa?.imagem ?? null, pequena: (limpa ?? inteira).pequena };
  } catch (erro) {
    throw erro instanceof ImagemRecusada ? erro : new ImagemRecusada('estragada');
  }
}

/** De "data:..." para os bytes que vão ao servidor. */
export function emBytes(imagem: string): Blob {
  const texto = atob(imagem.slice(imagem.indexOf(',') + 1));
  return new Blob([Uint8Array.from(texto, (letra) => letra.charCodeAt(0))]);
}
