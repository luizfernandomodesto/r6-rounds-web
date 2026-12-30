import * as buffer from 'node:buffer';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// Os tipos da Cloudflare chamam o Buffer de "any"; aqui ele ganha tipo de novo, e o resto do servidor usa estas funções.
interface FabricaDeBuffer {
  from(texto: string, formato: 'base64url'): Uint8Array;
  from(bytes: Uint8Array): { toString(formato: 'base64url' | 'base64'): string };
}
const Fabrica = (buffer as unknown as { Buffer: FabricaDeBuffer }).Buffer;

export const paraTexto = (bytes: Uint8Array): string => Fabrica.from(bytes).toString('base64url');
/** Para um endereço "data:", que não aceita o de cima. */
export const emBase64 = (bytes: Uint8Array): string => Fabrica.from(bytes).toString('base64');
export const deTexto = (texto: string): Uint8Array => new Uint8Array(Fabrica.from(texto, 'base64url'));

export function juntar(pedacos: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const inteiro = new Uint8Array(pedacos.reduce((total, p) => total + p.byteLength, 0));
  let onde = 0;
  for (const p of pedacos) {
    inteiro.set(p, onde);
    onde += p.byteLength;
  }
  return inteiro;
}

export const sha256 = (dado: string | Uint8Array): Buffer => createHash('sha256').update(dado).digest();
export const hmac = (chave: string | Uint8Array, dado: string | Uint8Array): Buffer =>
  createHmac('sha256', chave).update(dado).digest();

/** Um texto sorteado que ninguém adivinha (256 bits por padrão). */
export const sortear = (bytes = 32): string => randomBytes(bytes).toString('base64url');

/** Compara sem dar pista pelo tempo: os dois lados viram hashes do mesmo tamanho antes. */
export function iguais(a: string | Uint8Array, b: string | Uint8Array): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

/** Uma chave para cada uso, tiradas do mesmo segredo: quem descobrisse uma não teria as outras. */
export const chaveDe = (segredo: string, uso: string): Buffer => hmac(segredo, `site-dos-treinos:${uso}`);
