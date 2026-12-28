import { PAPEIS_DO_PEDIDO, type Papel, type Pessoa, VER_COMO } from '../shared/contrato';
import type { Banco } from './banco';
import { chaveDe, hmac, iguais, sha256, sortear } from './cripto';
import { PAPEL } from './esquema';
import { type Contexto, Recusa } from './pedido';
import { DIA, HORA } from './tempo';

/** Sem usar por 14 dias, cai. Usando sempre, dura até 60 dias e pede a senha de novo. */
const PARADA = 14 * DIA;
const MAXIMA = 60 * DIA;
/** De quanto em quanto tempo o uso é anotado: gravar a cada clique gastaria o plano grátis à toa. */
const ANOTA_A_CADA = HORA;

// "__Host-": o navegador só aceita com Secure, sem Domain e com Path=/; nenhum outro site consegue plantar um igual.
const COOKIE = '__Host-sessao';
const COOKIE_DO_APARELHO = '__Host-aparelho';
const comum = 'Path=/; HttpOnly; Secure; SameSite=Strict';

export interface Sessao {
  hash: string;
  pessoa: Pessoa;
}

function lerCookie(c: Contexto, nome: string): string | null {
  for (const parte of (c.req.header('Cookie') ?? '').split(';')) {
    const [chave, ...valor] = parte.trim().split('=');
    if (chave === nome) return valor.join('=');
  }
  return null;
}

const porCookie = (c: Contexto, valor: string): void => c.header('Set-Cookie', valor, { append: true });

export function apagarCookie(c: Contexto): void {
  porCookie(c, `${COOKIE}=; ${comum}; Max-Age=0`);
}

/** Abre uma sessão. Quem chama já conferiu, sem "await" no meio, que a pessoa está aceita. */
export function abrirSessao(b: Banco, c: Contexto, usuarioId: string): void {
  const agora = b.agora();
  const id = sortear();
  b.rodar(
    'INSERT INTO sessoes (hash, usuario_id, criada_em, usada_em, expira_em, limite_em) VALUES (?1, ?2, ?3, ?3, ?4, ?5)',
    hashDaSessao(id),
    usuarioId,
    agora,
    agora + PARADA,
    agora + MAXIMA,
  );
  porCookie(c, `${COOKIE}=${id}; ${comum}; Max-Age=${PARADA / 1000}`);
}

const hashDaSessao = (id: string): string => sha256(id).toString('base64url');

/**
 * Quem está pedindo. Confere no banco a cada pedido: quem foi bloqueado ou removido cai aqui no mesmo instante, mesmo com o
 * cookie na mão. Com "renovar", o uso estica o prazo da sessão (sai um cookie novo na resposta).
 */
function acharSessao(b: Banco, c: Contexto, renovar: boolean): Sessao | null {
  const id = lerCookie(c, COOKIE);
  if (!id || id.length !== 43) return null;
  const agora = b.agora();
  const linha = b.um<{ hash: string; usada_em: number; limite_em: number; id: string; nome: string; login: string; papel: Papel; jogador: string | null; dono: number }>(
    `SELECT s.hash, s.usada_em, s.limite_em, u.id, u.nome, u.login, ${PAPEL}, u.jogador, u.dono
       FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
      WHERE s.hash = ? AND s.expira_em > ? AND u.estado = 'aceito'`,
    hashDaSessao(id),
    agora,
  );
  if (!linha) return null;
  if (renovar && agora - linha.usada_em >= ANOTA_A_CADA) {
    const expira = Math.min(agora + PARADA, linha.limite_em);
    b.rodar('UPDATE sessoes SET usada_em = ?, expira_em = ? WHERE hash = ?', agora, expira, linha.hash);
    b.rodar('UPDATE usuarios SET ultimo_acesso = ? WHERE id = ?', agora, linha.id);
    porCookie(c, `${COOKIE}=${id}; ${comum}; Max-Age=${Math.floor((expira - agora) / 1000)}`);
  }
  return { hash: linha.hash, pessoa: { id: linha.id, nome: linha.nome, login: linha.login, papel: linha.papel, jogador: linha.jogador, ...(linha.dono ? { dono: true as const } : {}) } };
}

export function exigirSessao(b: Banco, c: Contexto, { renovar = true } = {}): Sessao {
  const sessao = acharSessao(b, c, renovar);
  if (!sessao) throw new Recusa('sem_sessao');
  return sessao;
}

export function exigirAdministrador(b: Banco, c: Contexto): Sessao {
  const sessao = exigirSessao(b, c);
  if (sessao.pessoa.papel !== 'admin') throw new Recusa('so_administrador');
  return sessao;
}

/**
 * Para quem o site está sendo mostrado: quem está pedindo ou, se é um administrador vendo como Player ou Staff, uma conta desse
 * tipo sem nada dela (sem jogador e sem goals próprios). Vale só para ler o que as telas mostram: quem ele é de verdade continua
 * vindo de `exigirSessao`.
 */
export function quemOlha(b: Banco, c: Contexto, opcoes: { renovar?: boolean } = {}): { pessoa: Pessoa; vendo?: true } {
  const { pessoa } = exigirSessao(b, c, opcoes);
  const papel = PAPEIS_DO_PEDIDO.find((p) => p === c.req.header(VER_COMO));
  if (pessoa.papel !== 'admin' || !papel) return { pessoa };
  return { pessoa: { id: '', nome: pessoa.nome, login: pessoa.login, papel, jogador: null }, vendo: true };
}

export function derrubarSessoes(b: Banco, usuarioId: string): void {
  b.rodar('DELETE FROM sessoes WHERE usuario_id = ?', usuarioId);
}

/**
 * O aparelho em que a pessoa já entrou uma vez ganha um cookie assinado. Ele não dá acesso a nada: só faz as tentativas
 * desse aparelho serem contadas à parte. Sem isso, qualquer um que soubesse o usuário do administrador poderia trancá-lo
 * para fora errando a senha dele de propósito.
 */
export function marcarAparelho(b: Banco, c: Contexto, usuarioId: string): void {
  const numero = sortear(12);
  porCookie(c, `${COOKIE_DO_APARELHO}=${numero}.${assinarAparelho(b, numero, usuarioId)}; ${comum}; Max-Age=${(365 * DIA) / 1000}`);
}

/** O número do aparelho, se ele já entrou como esta pessoa. */
export function aparelhoConhecido(b: Banco, c: Contexto, usuarioId: string): string | null {
  const [numero, assinatura] = (lerCookie(c, COOKIE_DO_APARELHO) ?? '').split('.');
  if (!numero || !assinatura || numero.length !== 16) return null;
  return iguais(assinatura, assinarAparelho(b, numero, usuarioId)) ? numero : null;
}

const assinarAparelho = (b: Banco, numero: string, usuarioId: string): string =>
  hmac(chaveDe(b.ambiente.SEGREDO!, 'aparelho'), `${numero}:${usuarioId}`).toString('base64url');
