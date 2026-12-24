import { randomBytes, timingSafeEqual } from 'node:crypto';
import { normalizarSenha, problemaDaSenha } from '../shared/senha';
import type { CodigoDeErro } from '../shared/contrato';
import type { Ambiente } from './ambiente';
import type { Custo } from './cofre';
import { chaveDe, deTexto, hmac, paraTexto, sha256 } from './cripto';
import { COMUNS } from './senhas-comuns';

/**
 * Como a senha é guardada: "s1$n$r$p$sal$resultado".
 *   1. HMAC-SHA256 da senha com o SEGREDO do servidor: quem copiasse só o banco não teria nem como começar a tentar;
 *   2. scrypt com sal próprio de cada pessoa, 16 MB de memória e 5 passadas (uma das opções recomendadas pela OWASP).
 */
const PADRAO: Custo = { n: 14, r: 8, p: 5 };
const VERSAO = 's1';
/** O teto do servidor da Cloudflare para 2^n x r x p (o Node não tem esse limite): acima disto toda senha daria erro. */
const TETO_DA_CLOUDFLARE = 2 ** 20;

function custoAtual(env: Ambiente): Custo {
  const [n, r, p] = (env.CUSTO_DA_SENHA ?? '').split(',').map(Number);
  const vale = (v: number | undefined, min: number, max: number): v is number => Number.isInteger(v) && v! >= min && v! <= max;
  return vale(n, 10, 15) && vale(r, 8, 8) && vale(p, 1, 10) && 2 ** n * r * p <= TETO_DA_CLOUDFLARE ? { n, r, p } : PADRAO;
}

async function moer(env: Ambiente, senha: string, sal: Uint8Array, custo: Custo): Promise<Uint8Array> {
  const comSegredo = hmac(chaveDe(env.SEGREDO!, 'senha'), normalizarSenha(senha));
  const vez = sal[0]! % 4; // quatro cofres: dois logins ao mesmo tempo raramente esperam um pelo outro
  return env.COFRE.getByName(`cofre-${vez}`).moer(new Uint8Array(comSegredo), sal, custo);
}

export async function guardarSenha(env: Ambiente, senha: string): Promise<string> {
  const custo = custoAtual(env);
  const sal = new Uint8Array(randomBytes(16));
  const resultado = await moer(env, senha, sal, custo);
  return [VERSAO, custo.n, custo.r, custo.p, paraTexto(sal), paraTexto(resultado)].join('$');
}

/**
 * Confere a senha. Com "guardada" nula (a pessoa não existe) faz a mesma conta com um sal qualquer e diz que não: o tempo da
 * resposta não conta se o usuário existe.
 */
export async function conferirSenha(env: Ambiente, senha: string, guardada: string | null): Promise<{ certa: boolean; refazer: boolean }> {
  const custo = custoAtual(env);
  const partes = guardada?.split('$') ?? [];
  if (partes.length !== 6 || partes[0] !== VERSAO) {
    await moer(env, senha, new Uint8Array(randomBytes(16)), custo);
    return { certa: false, refazer: false };
  }
  const usado: Custo = { n: Number(partes[1]), r: Number(partes[2]), p: Number(partes[3]) };
  const esperado = deTexto(partes[5]!);
  const resultado = await moer(env, senha, deTexto(partes[4]!), usado);
  const certa = resultado.length === esperado.length && timingSafeEqual(resultado, esperado);
  return { certa, refazer: certa && (usado.n !== custo.n || usado.r !== custo.r || usado.p !== custo.p) };
}

/** As regras da tela mais a lista das senhas mais usadas do mundo. */
export function recusarSenha(senha: string, login: string, nome: string): CodigoDeErro | null {
  const problema = problemaDaSenha(senha, login, nome);
  if (problema) return problema;
  return COMUNS.has(sha256(normalizarSenha(senha).toLowerCase()).subarray(0, 6).toString('base64url')) ? 'senha_comum' : null;
}
