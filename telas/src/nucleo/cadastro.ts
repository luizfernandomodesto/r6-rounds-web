import { FORMATO_DO_LOGIN, MAXIMO_DO_NOME } from '../../../shared/contrato';
import { entrada } from '../textos/entrada';
import type { Texto } from '../textos/tipos';

/** As mesmas regras do servidor, para avisar no campo antes de mandar. O servidor confere de novo. */
export const arrumarLogin = (login: string): string => login.trim().toLowerCase();

export function problemaDoLogin(login: string): Texto | null {
  return FORMATO_DO_LOGIN.test(arrumarLogin(login)) ? null : entrada.usuarioErrado;
}

export function problemaDoNome(nome: string): Texto | null {
  const n = [...nome.trim()].length;
  return n >= 2 && n <= MAXIMO_DO_NOME ? null : entrada.nomeErrado;
}
