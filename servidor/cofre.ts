import { DurableObject } from 'cloudflare:workers';
import { scryptSync } from 'node:crypto';
import type { Ambiente } from './ambiente';

export interface Custo {
  /** Memória e tempo: 2^n blocos. */
  n: number;
  r: number;
  p: number;
}

/**
 * Só a conta pesada da senha (scrypt). Mora num Durable Object à parte por dois motivos: no plano grátis um pedido comum tem
 * 10 ms de processador e aqui são 30 s; e enquanto ele pensa o banco continua atendendo os outros. Não guarda nada.
 */
export class Cofre extends DurableObject<Ambiente> {
  moer(senha: Uint8Array, sal: Uint8Array, custo: Custo): Uint8Array {
    const N = 2 ** custo.n;
    return new Uint8Array(
      scryptSync(senha, sal, 32, { N, r: custo.r, p: custo.p, maxmem: 128 * N * custo.r + 128 * custo.r * custo.p + 1024 * 1024 }),
    );
  }
}
