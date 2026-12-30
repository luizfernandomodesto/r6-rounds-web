/** Imagens de mentira, feitas byte a byte: as de verdade ficam para os testes do navegador. */
import { createHash } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';

const numero = (n: number): Buffer => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
export function pedaco(nome: string, dentro: Uint8Array): Buffer {
  const corpo = Buffer.concat([Buffer.from(nome, 'latin1'), dentro]);
  return Buffer.concat([numero(dentro.length), corpo, numero(crc32(corpo))]);
}
const ASSINATURA = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1');

/** Um PNG de uma cor só; `extra` = pedaços a mais, depois do cabeçalho; `linhas` = quantas vêm de verdade; `pintar` = a cor de cada ponto. */
export function png({ largura = 40, altura = 30, cor = [200, 30, 40, 255], extra = [], linhas = altura, pintar }: { largura?: number; altura?: number; cor?: number[]; extra?: Buffer[]; linhas?: number; pintar?: (x: number, y: number) => number[] } = {}): Uint8Array {
  const cabecalho = Buffer.concat([numero(largura), numero(altura), Buffer.from([8, 6, 0, 0, 0])]);
  const linha = (y: number): Buffer => Buffer.from([0, ...Array.from({ length: largura }, (_, x) => pintar?.(x, y) ?? cor).flat()]);
  const pontos = deflateSync(Buffer.concat(Array.from({ length: linhas }, (_, y) => linha(y))));
  return new Uint8Array(Buffer.concat([ASSINATURA, pedaco('IHDR', cabecalho), ...extra, pedaco('IDAT', pontos), pedaco('IEND', Buffer.alloc(0))]));
}

/** Um PNG sorteado, que não encolhe: quase o maior que o site aceita (62 KB). */
export function pngPesado(): Uint8Array {
  const [largura, altura] = [144, 107];
  const linha = 1 + largura * 4;
  const pontos = Buffer.concat(Array.from({ length: Math.ceil((altura * linha) / 32) }, (_, i) => createHash('sha256').update(`${i}`).digest())).subarray(0, altura * linha);
  for (let y = 0; y < altura; y++) pontos[y * linha] = 0;
  const cabecalho = Buffer.concat([numero(largura), numero(altura), Buffer.from([8, 6, 0, 0, 0])]);
  return new Uint8Array(Buffer.concat([ASSINATURA, pedaco('IHDR', cabecalho), pedaco('IDAT', deflateSync(pontos)), pedaco('IEND', Buffer.alloc(0))]));
}

/** O esqueleto de um WebP: os pedaços dados, com os tamanhos certos. */
export function webp(...pedacos: [string, Uint8Array][]): Uint8Array {
  const partes = pedacos.map(([nome, dentro]) => {
    const tamanho = Buffer.alloc(4);
    tamanho.writeUInt32LE(dentro.length);
    return Buffer.concat([Buffer.from(nome, 'latin1'), tamanho, dentro, Buffer.alloc(dentro.length % 2)]);
  });
  const corpo = Buffer.concat([Buffer.from('WEBP'), ...partes]);
  const tamanho = Buffer.alloc(4);
  tamanho.writeUInt32LE(corpo.length);
  return new Uint8Array(Buffer.concat([Buffer.from('RIFF'), tamanho, corpo]));
}
/** O cabeçalho de cada tipo de imagem do WebP, e `pontos` bytes depois dele. */
export const vp8l = (largura: number, altura: number, pontos = 12): Uint8Array => {
  const b = Buffer.alloc(5 + pontos);
  b[0] = 0x2f;
  b.writeUInt32LE(((largura - 1) | ((altura - 1) << 14)) >>> 0, 1);
  return new Uint8Array(b);
};
export const vp8 = (largura: number, altura: number, { primeira, pontos }: { primeira: number; pontos: number }): Uint8Array => {
  const b = Buffer.alloc(10 + pontos);
  b.writeUIntLE((primeira << 5) | 0x10, 0, 3);
  b.writeUIntLE(0x2a019d, 3, 3);
  b.writeUInt16LE(largura, 6);
  b.writeUInt16LE(altura, 8);
  return new Uint8Array(b);
};
