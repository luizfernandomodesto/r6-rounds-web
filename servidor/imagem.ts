/**
 * A imagem de uma logo, conferida pelos bytes: o navegador do administrador já a deixou pronta (telas/src/paginas/pessoas/logos), mas
 * aqui ninguém confia nele. Só entra WebP ou PNG parado, dentro do quadro das logos, e só a imagem é guardada. O PNG é aberto e tem que
 * ter todos os pontos; os do WebP não dá para abrir aqui, então dele se confere cada pedaço e o tamanho. SVG não entra: é um documento,
 * que pode trazer programa e pedir coisas de fora.
 */
import { inflateSync } from 'node:zlib';
import { juntar } from './cripto';

export interface ImagemConferida {
  tipo: 'image/webp' | 'image/png';
  bytes: Uint8Array;
}

export interface Quadro {
  largura: number;
  altura: number;
}
const cabeNoQuadro = (quadro: Quadro, largura: number, altura: number): boolean => largura >= 1 && altura >= 1 && largura <= quadro.largura && altura <= quadro.altura;
const letras = (b: Uint8Array, de: number, ate: number): string => String.fromCharCode(...b.subarray(de, ate));
const visao = (b: Uint8Array): DataView => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** null = não é uma imagem que o site aceita, ou não cabe no quadro. */
export const conferirImagem = (bytes: Uint8Array, quadro: Quadro): ImagemConferida | null => conferirPng(bytes, quadro) ?? conferirWebp(bytes, quadro);

// ---------------------------------------------------------------- PNG

const ASSINATURA = '\x89PNG\r\n\x1a\n';
/** O que faz a imagem. O resto (a câmera, o programa, a data, texto) sai antes de guardar. */
const DA_IMAGEM = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND', 'sRGB', 'gAMA']);
/** Quantos números por ponto em cada tipo de cor. */
const CANAIS: Readonly<Record<number, number>> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

function conferirPng(b: Uint8Array, quadro: Quadro): ImagemConferida | null {
  if (b.length < 8 || letras(b, 0, 8) !== ASSINATURA) return null;
  const v = visao(b);
  const ficam = [b.subarray(0, 8)];
  const pontos: Uint8Array[] = [];
  let porDentro = 0;
  let fim = false;
  for (let i = 8; i < b.length; ) {
    if (fim || i + 12 > b.length) return null;
    const proximo = i + 12 + v.getUint32(i);
    if (proximo > b.length) return null;
    const nome = letras(b, i + 4, i + 8);
    const dentro = b.subarray(i + 8, proximo - 4);
    if ((nome === 'IHDR') !== (i === 8)) return null;
    if (nome === 'IHDR') {
      if (dentro.length !== 13) return null;
      const [largura, altura] = [v.getUint32(i + 8), v.getUint32(i + 12)];
      const canais = CANAIS[dentro[9]!];
      // (o último é o entrelaçado, que nenhum navegador escreve)
      if (!cabeNoQuadro(quadro, largura, altura) || !canais || ![1, 2, 4, 8, 16].includes(dentro[8]!) || dentro[12] !== 0) return null;
      porDentro = altura * (1 + Math.ceil((largura * canais * dentro[8]!) / 8));
    }
    if (nome === 'IDAT') pontos.push(dentro);
    fim = nome === 'IEND';
    if (DA_IMAGEM.has(nome)) ficam.push(b.subarray(i, proximo));
    i = proximo;
  }
  if (!fim) return null;
  try {
    // aberta, tem exatamente os pontos que o cabeçalho diz: nem cortada, nem com mais do que mostra
    if (inflateSync(juntar(pontos), { maxOutputLength: porDentro + 1 }).length !== porDentro) return null;
  } catch {
    return null;
  }
  return { tipo: 'image/png', bytes: juntar(ficam) };
}

// ---------------------------------------------------------------- WebP

const inteiro24 = (b: Uint8Array, i: number): number => b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16);

/** Nem a imagem de um ponto só cabe em menos do que isto: é um cabeçalho sem nada dentro. */
const MINIMO_DO_VP8L = 12;
/** Na tela do WebP, o aviso de que há um perfil de cor. */
const TEM_PERFIL = 0x20;

/** O tamanho escrito na própria imagem, em cada um dos dois jeitos de guardá-la; null = não é uma, ou faltam os pontos. */
function tamanhoDoQuadro(nome: string, b: Uint8Array): [number, number] | null {
  if (nome === 'VP8 ') {
    if (b.length < 10 || (b[0]! & 1) !== 0 || inteiro24(b, 3) !== 0x2a019d) return null;
    // a primeira parte tem o tamanho escrito, e os pontos vêm depois dela
    const primeira = inteiro24(b, 0) >>> 5;
    if (primeira === 0 || 10 + primeira >= b.length) return null;
    return [(b[6]! | (b[7]! << 8)) & 0x3fff, (b[8]! | (b[9]! << 8)) & 0x3fff];
  }
  if (b.length < MINIMO_DO_VP8L || b[0] !== 0x2f) return null;
  const n = visao(b).getUint32(1, true);
  return [(n & 0x3fff) + 1, ((n >>> 14) & 0x3fff) + 1];
}

function conferirWebp(b: Uint8Array, cabe: Quadro): ImagemConferida | null {
  if (b.length < 20 || letras(b, 0, 4) !== 'RIFF' || letras(b, 8, 12) !== 'WEBP') return null;
  const v = visao(b);
  if (v.getUint32(4, true) + 8 !== b.length) return null;
  let tela: [number, number] | null = null;
  let quadro: [number, number] | null = null;
  const ficam: Uint8Array[] = [];
  for (let i = 12; i < b.length; ) {
    if (i + 8 > b.length) return null;
    const nome = letras(b, i, i + 4);
    const tamanho = v.getUint32(i + 4, true);
    const dentro = b.subarray(i + 8, i + 8 + tamanho);
    if (dentro.length !== tamanho) return null;
    const inteiro = b.slice(i, i + 8 + tamanho + (tamanho % 2));
    if (nome === 'VP8X') {
      if (i !== 12 || tamanho !== 10) return null;
      inteiro[8]! &= ~TEM_PERFIL;
      tela = [inteiro24(dentro, 4) + 1, inteiro24(dentro, 7) + 1];
    } else if (nome === 'VP8 ' || nome === 'VP8L') {
      if (quadro) return null;
      quadro = tamanhoDoQuadro(nome, dentro);
      if (!quadro) return null;
    } else if (nome !== 'ALPH' && nome !== 'ICCP') return null; // animação, dados da câmera ou outra coisa
    // (o perfil de cor sai: cabe qualquer coisa nele, e as cores da tela não precisam)
    if (nome !== 'ICCP') ficam.push(inteiro);
    i += 8 + tamanho + (tamanho % 2);
  }
  if (!quadro || !cabeNoQuadro(cabe, ...quadro) || (tela && tela.join() !== quadro.join())) return null;
  const bytes = juntar([b.subarray(0, 12), ...ficam]);
  visao(bytes).setUint32(4, bytes.length - 8, true);
  return { tipo: 'image/webp', bytes };
}
