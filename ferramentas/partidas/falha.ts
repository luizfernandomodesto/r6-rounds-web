import type { FalhaDoColetor } from '../../shared/partidas.ts';

/** A rodada para aqui, sem gravar nada. O texto vai para um registro público: nunca leva endereço, nome de time nem senha. */
export class Parada extends Error {
  readonly codigo: FalhaDoColetor;
  readonly http: number | null;
  /** A fonte pediu para esperar: nada mais se pede a ela nesta rodada. */
  readonly espera: boolean;

  constructor(codigo: FalhaDoColetor, mensagem: string, http: number | null = null, espera = http === 429) {
    super(mensagem);
    this.codigo = codigo;
    this.http = http;
    this.espera = espera;
  }
}
