import { FORMATO_DO_LOGIN, MAXIMO_DO_NOME, PAPEIS_DO_PEDIDO, type Estado, type Papel, type Pessoa, type RespostaEu, type RespostaSituacao } from '../shared/contrato';
import { normalizarLogin } from '../shared/senha';
import { configurado } from './ambiente';
import type { Banco } from './banco';
import { iguais, sha256, sortear } from './cripto';
import { PAPEL } from './esquema';
import { type Contexto, lerCampos, origemEmbaralhada, pais, Recusa } from './pedido';
import { conferirSenha, guardarSenha, recusarSenha } from './senhas';
import { abrirSessao, aparelhoConhecido, apagarCookie, derrubarSessoes, exigirSessao, marcarAparelho } from './sessoes';
import { DIA, HORA, MINUTO } from './tempo';
import { contarTentativa, devolverTentativa, esquecerTentativas, type Limite } from './tentativas';
import { escondidosDe } from './visao';

const SENHA = 1024; // folga: a regra de verdade (10 a 128) é conferida depois, com a mensagem certa
const MAXIMO_ESPERANDO = 100;

interface UsuarioNoBanco extends Record<string, string | number | null> {
  id: string;
  nome: string;
  login: string;
  senha: string;
  estado: Estado;
  papel: Papel;
  jogador: string | null;
  dono: number;
}

const acharPorLogin = (b: Banco, login: string): UsuarioNoBanco | null =>
  b.um<UsuarioNoBanco>(`SELECT u.id, u.nome, u.login, u.senha, u.estado, ${PAPEL}, u.jogador, u.dono FROM usuarios u WHERE u.login = ?`, login);

export const instalado = (b: Banco): boolean => b.um('SELECT 1 AS sim FROM codigos_usados LIMIT 1') !== null;

export function situacao(b: Banco): RespostaSituacao {
  return { instalado: instalado(b), configurado: configurado(b.ambiente) };
}

function limparNome(nome: string): string {
  const limpo = nome.normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (limpo.length < 2 || limpo.length > MAXIMO_DO_NOME) throw new Recusa('campo_invalido', { campo: 'nome' });
  return limpo;
}

async function lerCadastro<N extends string = never>(c: Contexto, mais?: Record<N, number>, seFaltar?: Partial<Record<N, string>>) {
  type Nome = 'nome' | 'login' | 'senha' | N;
  const campos = await lerCampos<Nome>(c, { nome: 200, login: 200, senha: SENHA, ...mais } as Record<Nome, number>, seFaltar as Partial<Record<Nome, string>>);
  const nome = limparNome(campos.nome);
  const login = normalizarLogin(campos.login);
  if (!FORMATO_DO_LOGIN.test(login)) throw new Recusa('campo_invalido', { campo: 'login' });
  return { campos, nome, login };
}

function exigirSenhaBoa(senha: string, login: string, nome: string): void {
  const problema = recusarSenha(senha, login, nome);
  if (problema) throw new Recusa(problema, { campo: 'senha' });
}

/**
 * O primeiro administrador, que fica como dono do site (administracao.ts protege a conta dele). O código vale uma vez: dois
 * pedidos ao mesmo tempo com o código certo, só um passa. Trocar o código na hospedagem abre a porta de novo, uma vez; é a
 * saída se o dono esquecer a senha, e quem entra por ela passa a ser o dono.
 */
export async function instalar(b: Banco, c: Contexto): Promise<Response> {
  const limites: Limite[] = [
    { chave: `instalar:ip:${origemEmbaralhada(c)}`, maximo: 5, janela: HORA },
    { chave: 'instalar:todos', maximo: 30, janela: HORA },
  ];
  const { campos, nome, login } = await lerCadastro(c, { codigo: 300 });
  contarTentativa(b, limites);
  const certo = b.ambiente.CODIGO_INSTALACAO!.trim();
  if (!iguais(campos.codigo.trim(), certo)) throw new Recusa('codigo_errado');
  const hashDoCodigo = sha256(certo).toString('base64url');
  const jaUsado = (): boolean => b.um('SELECT 1 AS sim FROM codigos_usados WHERE hash = ?', hashDoCodigo) !== null;
  if (jaUsado()) throw new Recusa('ja_instalado');
  exigirSenhaBoa(campos.senha, login, nome);
  const senha = await guardarSenha(b.ambiente, campos.senha);

  // daqui até o fim ninguém passa na frente
  const id = sortear(12);
  b.transacao(() => {
    if (jaUsado()) throw new Recusa('ja_instalado');
    const agora = b.agora();
    const conta = b.um<{ id: string }>('SELECT id FROM usuarios WHERE login = ?', login);
    // o dono é um só: quem usou o código por último
    b.rodar('UPDATE usuarios SET dono = 0 WHERE dono = 1');
    if (conta) {
      // resgate: quem tem a hospedagem na mão retoma a própria conta
      b.rodar("UPDATE usuarios SET nome = ?, senha = ?, estado = 'aceito', papel = 'admin', dono = 1 WHERE id = ?", nome, senha, conta.id);
      derrubarSessoes(b, conta.id);
      b.rodar('DELETE FROM links_de_senha WHERE usuario_id = ?', conta.id);
    } else {
      b.rodar(
        "INSERT INTO usuarios (id, nome, login, senha, estado, papel, criado_em, decidido_em, dono) VALUES (?1, ?2, ?3, ?4, 'aceito', 'admin', ?5, ?5, 1)",
        id, nome, login, senha, agora,
      );
    }
    b.rodar('INSERT INTO codigos_usados (hash, usado_em) VALUES (?, ?)', hashDoCodigo, agora);
    b.anotar('instalou', { quem: nome, pais: pais(c) });
    entrarComo(b, c, conta?.id ?? id);
  });
  // a tela entra direto com esta resposta: tem que ser a mesma do GET /api/eu
  return c.json(eu(b, acharPorLogin(b, login)!), 201);
}

/**
 * Pede para entrar. A resposta é a mesma se o usuário já existe, para o cadastro não entregar quem usa o site. Não é
 * sigilo completo: quem tentar entrar depois com a senha que mandou percebe a diferença (conta nova espera; conta que
 * já existia recusa a senha). Risco aceito: o que se descobre é só um nome de usuário, e há limite de tentativas.
 */
export async function cadastrar(b: Banco, c: Contexto): Promise<Response> {
  if (!instalado(b)) throw new Recusa('nao_instalado');
  const { campos, nome, login } = await lerCadastro(c, { papel: 20 }, { papel: 'player' }); // sem a função = página aberta antes de ela existir; quem aceita vê e muda
  const papel = PAPEIS_DO_PEDIDO.find((p) => p === campos.papel);
  if (!papel) throw new Recusa('campo_invalido', { campo: 'papel' });
  exigirSenhaBoa(campos.senha, login, nome);
  contarTentativa(b, [
    { chave: `cadastro:ip:${origemEmbaralhada(c)}`, maximo: 15, janela: HORA }, // cabe o time inteiro na mesma internet
    { chave: 'cadastro:todos', maximo: 60, janela: DIA },
  ]);
  const esperando = b.um<{ n: number }>("SELECT COUNT(*) AS n FROM usuarios WHERE estado = 'esperando'")!.n;
  if (esperando >= MAXIMO_ESPERANDO) throw new Recusa('muitas_tentativas', { espera: DIA / 1000 });
  const senha = await guardarSenha(b.ambiente, campos.senha);

  b.transacao(() => {
    const dono = b.um<{ nome: string }>('SELECT nome FROM usuarios WHERE login = ?', login);
    if (dono) {
      b.anotar('cadastro_repetido', { alvo: dono.nome, pais: pais(c) });
    } else {
      b.rodar(
        "INSERT INTO usuarios (id, nome, login, senha, estado, papel, funcao, criado_em) VALUES (?, ?, ?, ?, 'esperando', 'usuario', ?, ?)",
        sortear(12), nome, login, senha, papel, b.agora(),
      );
      b.anotar('cadastro', { alvo: nome, pais: pais(c) });
    }
  });
  return c.json({ ok: true, estado: 'esperando' }, 202);
}

export async function entrar(b: Banco, c: Contexto): Promise<Response> {
  const campos = await lerCampos(c, { login: 200, senha: SENHA });
  const login = normalizarLogin(campos.login);
  const achar = (): UsuarioNoBanco | null => acharPorLogin(b, login);
  const antes = achar();

  const ip = origemEmbaralhada(c);
  const loginCurto = sha256(login).subarray(0, 12).toString('base64url');
  const aparelho = antes && aparelhoConhecido(b, c, antes.id);
  const doIp: Limite = { chave: `entrar:ip:${ip}`, maximo: 30, janela: 15 * MINUTO };
  const daqui: Limite = aparelho
    ? { chave: `entrar:aparelho:${aparelho}`, maximo: 10, janela: 15 * MINUTO }
    : { chave: `entrar:daqui:${loginCurto}:${ip}`, maximo: 5, janela: 15 * MINUTO };
  // de vários lugares ao mesmo tempo, contra a mesma pessoa
  const deTodoLado: Limite[] = aparelho ? [] : [{ chave: `entrar:pessoa:${loginCurto}`, maximo: 40, janela: HORA }];
  contarTentativa(b, [doIp, daqui, ...deTodoLado], () => b.anotar('entrada_travada', { ...(antes && { alvo: antes.nome }), pais: pais(c) }));

  const { certa, refazer } = await conferirSenha(b.ambiente, campos.senha, antes?.senha ?? null);
  if (!antes || !certa) {
    // o que foi digitado não vai para o registro: às vezes a pessoa digita a senha no campo do usuário
    if (antes) b.anotar('entrada_errada', { alvo: antes.nome, pais: pais(c) });
    throw new Recusa('login_ou_senha');
  }
  const refeita = refazer ? await guardarSenha(b.ambiente, campos.senha) : null;

  // enquanto a senha era conferida a pessoa pode ter sido removida, bloqueada ou ter trocado a senha: olha de novo
  const agoraMesmo = achar();
  if (!agoraMesmo || agoraMesmo.id !== antes.id || agoraMesmo.senha !== antes.senha) throw new Recusa('login_ou_senha');
  devolverTentativa(b, [doIp, ...deTodoLado]);
  esquecerTentativas(b, daqui.chave);
  if (agoraMesmo.estado !== 'aceito') {
    b.anotar('entrada_negada', { alvo: agoraMesmo.nome, pais: pais(c) });
    throw new Recusa(agoraMesmo.estado);
  }
  b.transacao(() => {
    if (refeita) b.rodar('UPDATE usuarios SET senha = ? WHERE id = ?', refeita, agoraMesmo.id);
    entrarComo(b, c, agoraMesmo.id);
    b.anotar('entrou', { quem: agoraMesmo.nome, pais: pais(c) });
  });
  return c.json(eu(b, agoraMesmo));
}

function entrarComo(b: Banco, c: Contexto, id: string): void {
  abrirSessao(b, c, id);
  marcarAparelho(b, c, id);
  b.rodar('UPDATE usuarios SET ultimo_acesso = ? WHERE id = ?', b.agora(), id);
}

/** "dono" vem 0 ou 1 do banco, ou true da sessão. */
export function eu(b: Banco, p: Omit<Pessoa, 'dono'> & { dono?: number | true }): RespostaEu {
  const pessoa: Pessoa = { id: p.id, nome: p.nome, login: p.login, papel: p.papel, jogador: p.jogador, ...(p.dono ? { dono: true as const } : {}) };
  const escondidos = escondidosDe(b, p.papel);
  if (p.papel !== 'admin') return { pessoa, escondidos };
  return {
    pessoa,
    escondidos,
    admin: {
      esperando: b.um<{ n: number }>("SELECT COUNT(*) AS n FROM usuarios WHERE estado = 'esperando'")!.n,
      remessaSegurada: b.um("SELECT 1 AS sim FROM remessas WHERE estado = 'segurada'") !== null,
    },
  };
}

export function sair(b: Banco, c: Contexto, deTodos: boolean): Response {
  const sessao = exigirSessao(b, c);
  if (deTodos) derrubarSessoes(b, sessao.pessoa.id);
  else b.rodar('DELETE FROM sessoes WHERE hash = ?', sessao.hash);
  b.anotar(deTodos ? 'saiu_de_todos' : 'saiu', { quem: sessao.pessoa.nome, pais: pais(c) });
  apagarCookie(c);
  // os anexos dos goals ficam guardados no navegador, e o "voltar" os mostra sem perguntar ao servidor
  c.header('Clear-Site-Data', '"cache"');
  return c.json({ ok: true });
}

/** Troca a própria senha: pede a atual, derruba os outros aparelhos e segue neste. */
export async function trocarSenha(b: Banco, c: Contexto): Promise<Response> {
  const { pessoa } = exigirSessao(b, c);
  const campos = await lerCampos(c, { atual: SENHA, nova: SENHA });
  exigirSenhaBoa(campos.nova, pessoa.login, pessoa.nome);
  const limite: Limite = { chave: `trocar:${pessoa.id}`, maximo: 5, janela: 15 * MINUTO };
  contarTentativa(b, [limite]);
  const guardada = b.um<{ senha: string }>('SELECT senha FROM usuarios WHERE id = ?', pessoa.id)?.senha ?? null;
  const { certa } = await conferirSenha(b.ambiente, campos.atual, guardada);
  if (!certa) throw new Recusa('senha_atual_errada', { campo: 'atual' });
  const nova = await guardarSenha(b.ambiente, campos.nova);

  b.transacao(() => {
    exigirSessao(b, c); // pode ter caído enquanto a conta era feita
    if (b.um<{ senha: string }>('SELECT senha FROM usuarios WHERE id = ?', pessoa.id)?.senha !== guardada) throw new Recusa('senha_atual_errada', { campo: 'atual' });
    esquecerTentativas(b, limite.chave);
    b.rodar('UPDATE usuarios SET senha = ? WHERE id = ?', nova, pessoa.id);
    b.rodar('DELETE FROM links_de_senha WHERE usuario_id = ?', pessoa.id);
    derrubarSessoes(b, pessoa.id);
    abrirSessao(b, c, pessoa.id);
    b.anotar('senha_trocada', { quem: pessoa.nome, pais: pais(c) });
  });
  return c.json({ ok: true });
}

// ---------------------------------------------------------------- o link de senha nova

export const VALIDADE_DO_LINK = DIA;

/** O dono do link, se ele ainda vale. */
function donoDoLink(b: Banco, codigo: string) {
  return b.um<{ hash: string; id: string; nome: string; login: string; expira_em: number }>(
    `SELECT l.hash, l.expira_em, u.id, u.nome, u.login FROM links_de_senha l JOIN usuarios u ON u.id = l.usuario_id
      WHERE l.hash = ? AND l.expira_em > ? AND u.estado IN ('aceito', 'esperando')`,
    sha256(codigo).toString('base64url'),
    b.agora(),
  );
}

const limitesDoLink = (c: Contexto): Limite[] => [{ chave: `link:ip:${origemEmbaralhada(c)}`, maximo: 20, janela: HORA }];

/** Diz de quem é o link, para a tela mostrar "senha nova para fulano". */
export async function conferirLink(b: Banco, c: Contexto): Promise<Response> {
  const { codigo } = await lerCampos(c, { codigo: 100 });
  const limites = limitesDoLink(c);
  contarTentativa(b, limites);
  const dono = donoDoLink(b, codigo);
  if (!dono) throw new Recusa('link_invalido');
  devolverTentativa(b, limites);
  return c.json({ nome: dono.nome, login: dono.login, expiraEm: dono.expira_em });
}

/** Usa o link: vale uma vez, e uma senha recusada não gasta o link. */
export async function usarLink(b: Banco, c: Contexto): Promise<Response> {
  const campos = await lerCampos(c, { codigo: 100, senha: SENHA });
  const limites = limitesDoLink(c);
  contarTentativa(b, limites);
  const dono = donoDoLink(b, campos.codigo);
  if (!dono) throw new Recusa('link_invalido');
  devolverTentativa(b, limites);
  exigirSenhaBoa(campos.senha, dono.login, dono.nome);
  const senha = await guardarSenha(b.ambiente, campos.senha);

  b.transacao(() => {
    if (!donoDoLink(b, campos.codigo)) throw new Recusa('link_invalido'); // outro pedido usou antes
    b.rodar('DELETE FROM links_de_senha WHERE hash = ?', dono.hash);
    b.rodar('UPDATE usuarios SET senha = ? WHERE id = ?', senha, dono.id);
    derrubarSessoes(b, dono.id);
    b.anotar('senha_trocada_por_link', { quem: dono.nome, pais: pais(c) });
  });
  return c.json({ ok: true });
}
