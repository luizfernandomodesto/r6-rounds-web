import { type Estado, type EventoDoRegistro, MAXIMO_DO_JOGADOR, type Papel, type PapelDoPedido, type RespostaLinkDeSenha, type RespostaRegistro, type RespostaUsuarios, type TipoDeEvento, type UsuarioNaLista } from '../shared/contrato';
import type { Banco } from './banco';
import { ajustesDaChave } from './dados';
import { VALIDADE_DO_LINK } from './contas';
import { sha256, sortear } from './cripto';
import { PAPEL } from './esquema';
import { type Contexto, lerCampos, pais, Recusa } from './pedido';
import { derrubarSessoes, exigirAdministrador } from './sessoes';

interface Alvo extends Record<string, string | number> {
  id: string;
  nome: string;
  estado: Estado;
  papel: Papel;
  /** 1 = o primeiro administrador. */
  dono: number;
}

export function listarUsuarios(b: Banco): RespostaUsuarios {
  const linhas = b.todos<{
    id: string; nome: string; login: string; estado: Estado; papel: Papel; criado_em: number;
    decidido_em: number | null; decidido_por: string | null; ultimo_acesso: number | null; sessoes: number; jogador: string | null; dono: number;
  }>(
    `SELECT u.id, u.nome, u.login, u.estado, ${PAPEL}, u.criado_em, u.decidido_em, u.decidido_por, u.ultimo_acesso, u.jogador, u.dono,
            (SELECT COUNT(*) FROM sessoes s WHERE s.usuario_id = u.id AND s.expira_em > ?) AS sessoes
       FROM usuarios u ORDER BY u.estado = 'esperando' DESC, u.nome COLLATE NOCASE`,
    b.agora(),
  );
  const [autorDaChave, autorDaDasPartidas, autorDaStats] = [b.lerAjuste(ajustesDaChave('envio').autor), b.lerAjuste(ajustesDaChave('partidas').autor), b.lerAjuste(ajustesDaChave('stats').autor)];
  const usuarios: UsuarioNaLista[] = linhas.map((l) => ({
    id: l.id, nome: l.nome, login: l.login, estado: l.estado, papel: l.papel, criadoEm: l.criado_em,
    decididoEm: l.decidido_em, decididoPor: l.decidido_por, ultimoAcesso: l.ultimo_acesso, sessoesAbertas: l.sessoes, jogador: l.jogador, dono: l.dono === 1,
    fezAChave: l.id === autorDaChave, fezAChaveDasPartidas: l.id === autorDaDasPartidas, fezAChaveDosStats: l.id === autorDaStats,
  }));
  return { usuarios };
}

/**
 * A conta do primeiro administrador é protegida: ninguém a bloqueia, remove, rebaixa nem desconecta, nem ela mesma. Como
 * ela é sempre de um administrador aceito, o site nunca fica sem quem mande. A saída, se esta pessoa esquecer a senha, é o
 * código de instalação na hospedagem (contas.ts).
 */
function protegerDono(alvo: Alvo): void {
  if (alvo.dono === 1) throw new Recusa('dono');
}

/**
 * Quem perde o lugar de administrador (ou a entrada) leva embora o que criou e ainda abre portas: os links de senha
 * nova que gerou e as senhas da planilha e dos coletores, se foi ele quem gerou.
 */
function desligarOQueCriou(b: Banco, alvo: Alvo, quem: string): void {
  b.rodar('DELETE FROM links_de_senha WHERE criado_por = ?', alvo.id);
  for (const de of ['envio', 'partidas', 'stats'] as const) {
    const ajustes = ajustesDaChave(de);
    if (b.lerAjuste(ajustes.autor) !== alvo.id) continue;
    for (const nome of Object.values(ajustes)) b.gravarAjuste(nome, null);
    b.anotar(({ envio: 'chave_envio_desligada', partidas: 'chave_partidas_desligada', stats: 'chave_stats_desligada' } as const)[de], { quem, alvo: alvo.nome });
  }
}

interface Acao {
  evento: TipoDeEvento;
  /** De que situação a pessoa pode estar vindo. */
  de: readonly Estado[];
  fazer: (b: Banco, alvo: Alvo, quem: string) => void;
}

function mudarEstado(para: Estado): Acao['fazer'] {
  return (b, alvo, quem) => {
    b.rodar('UPDATE usuarios SET estado = ?, decidido_em = ?, decidido_por = ? WHERE id = ?', para, b.agora(), quem, alvo.id);
    if (para !== 'aceito') derrubarSessoes(b, alvo.id);
  };
}

const QUALQUER: readonly Estado[] = ['esperando', 'aceito', 'bloqueado', 'recusado'];

function mudarPapel(para: PapelDoPedido): Acao['fazer'] {
  return (b, alvo, quem) => {
    if (alvo.papel === para) throw new Recusa('estado_errado');
    protegerDono(alvo);
    // a comissão não joga: a conta deixa de ser um jogador
    b.rodar("UPDATE usuarios SET papel = 'usuario', funcao = ?1, jogador = CASE ?1 WHEN 'staff' THEN NULL ELSE jogador END WHERE id = ?2", para, alvo.id);
    if (alvo.papel === 'admin') desligarOQueCriou(b, alvo, quem);
  };
}

export const ACOES = {
  aceitar: { evento: 'aceitou', de: ['esperando', 'recusado'], fazer: mudarEstado('aceito') },
  recusar: {
    evento: 'recusou',
    de: ['esperando'],
    fazer: (b, alvo, quem) => {
      mudarEstado('recusado')(b, alvo, quem);
      b.rodar('DELETE FROM links_de_senha WHERE usuario_id = ?', alvo.id);
    },
  },
  bloquear: {
    evento: 'bloqueou',
    de: ['aceito'],
    fazer: (b, alvo, quem) => {
      protegerDono(alvo);
      mudarEstado('bloqueado')(b, alvo, quem);
      b.rodar('DELETE FROM links_de_senha WHERE usuario_id = ?', alvo.id);
      desligarOQueCriou(b, alvo, quem);
    },
  },
  desbloquear: { evento: 'desbloqueou', de: ['bloqueado'], fazer: mudarEstado('aceito') },
  remover: {
    evento: 'removeu',
    de: QUALQUER,
    fazer: (b, alvo, quem) => {
      protegerDono(alvo);
      derrubarSessoes(b, alvo.id);
      b.rodar('DELETE FROM links_de_senha WHERE usuario_id = ?', alvo.id);
      desligarOQueCriou(b, alvo, quem);
      b.rodar('DELETE FROM usuarios WHERE id = ?', alvo.id);
    },
  },
  // o papel: a ação tem o nome do que a pessoa passa a ser
  admin: {
    evento: 'promoveu',
    de: ['aceito'],
    fazer: (b, alvo) => {
      if (alvo.papel === 'admin') throw new Recusa('estado_errado');
      b.rodar("UPDATE usuarios SET papel = 'admin' WHERE id = ?", alvo.id);
    },
  },
  staff: { evento: 'virou_staff', de: QUALQUER, fazer: mudarPapel('staff') },
  player: { evento: 'virou_player', de: QUALQUER, fazer: mudarPapel('player') },
  desconectar: {
    evento: 'derrubou_sessoes',
    de: ['aceito'],
    fazer: (b, alvo) => {
      protegerDono(alvo);
      derrubarSessoes(b, alvo.id);
    },
  },
  'sem-jogador': { evento: 'desligou_jogador', de: QUALQUER, fazer: (b, alvo) => b.rodar('UPDATE usuarios SET jogador = NULL WHERE id = ?', alvo.id) },
} as const satisfies Record<string, Acao>;

export type NomeDaAcao = keyof typeof ACOES;
export const ehAcao = (nome: string): nome is NomeDaAcao => Object.hasOwn(ACOES, nome);

/** Faz uma ação do administrador sobre uma pessoa. Sem "await": dois administradores nunca se atropelam. */
export function agir(b: Banco, c: Contexto, nome: NomeDaAcao, id: string): Response {
  const acao: Acao = ACOES[nome];
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const alvo = acharAlvo(b, id, acao.de);
    acao.fazer(b, alvo, quem.nome);
    b.anotar(acao.evento, { quem: quem.nome, alvo: alvo.nome, pais: pais(c) });
  });
  return c.json({ ok: true });
}

function acharAlvo(b: Banco, id: string, de: readonly Estado[]): Alvo {
  const alvo = b.um<Alvo>(`SELECT u.id, u.nome, u.estado, ${PAPEL}, u.dono FROM usuarios u WHERE u.id = ?`, id);
  if (!alvo) throw new Recusa('nao_existe');
  if (!de.includes(alvo.estado)) throw new Recusa('estado_errado');
  return alvo;
}

/** O nome de um jogador, do jeito que fica guardado (na conta e nos goals: é por ele que os dois se encontram). */
export function limparJogador(jogador: string): string {
  const nome = jogador.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (nome === '' || nome.length > MAXIMO_DO_JOGADOR) throw new Recusa('campo_invalido', { campo: 'jogador' });
  return nome;
}

/**
 * Diz qual jogador a conta é, pelo nome do título das colunas da planilha (o servidor não lê a planilha para conferir:
 * nome que não está nos dados a tela trata como sem jogador). Para tirar, a ação "sem-jogador".
 */
export async function ligarJogador(b: Banco, c: Contexto, id: string): Promise<Response> {
  const nome = limparJogador((await lerCampos(c, { jogador: MAXIMO_DO_JOGADOR * 2 })).jogador);
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const alvo = acharAlvo(b, id, QUALQUER);
    if (alvo.papel === 'staff') throw new Recusa('estado_errado');
    b.rodar('UPDATE usuarios SET jogador = ? WHERE id = ?', nome, alvo.id);
    b.anotar('ligou_jogador', { quem: quem.nome, alvo: alvo.nome, pais: pais(c), detalhe: { jogador: nome } });
  });
  return c.json({ ok: true });
}

/**
 * Apaga de uma vez todos os pedidos que estão esperando e zera a conta de cadastros do dia. É a saída quando alguém
 * enche a fila de pedidos falsos. A conta por lugar (IP) continua: quem encheu segue travado por até uma hora.
 */
export function apagarPedidos(b: Banco, c: Contexto): Response {
  const apagados = b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const n = b.um<{ n: number }>("SELECT COUNT(*) AS n FROM usuarios WHERE estado = 'esperando'")!.n;
    b.rodar("DELETE FROM usuarios WHERE estado = 'esperando'");
    b.rodar("DELETE FROM tentativas WHERE chave = 'cadastro:todos'");
    b.anotar('pedidos_apagados', { quem: quem.nome, pais: pais(c), detalhe: { quantos: n } });
    return n;
  });
  return c.json({ ok: true, apagados });
}

/** Um link para a pessoa criar uma senha nova: vale uma vez, por um dia. Gerar outro cancela o anterior. */
export function gerarLinkDeSenha(b: Banco, c: Contexto, id: string): Response {
  const codigo = sortear();
  const expiraEm = b.agora() + VALIDADE_DO_LINK;
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const alvo = acharAlvo(b, id, ['aceito', 'esperando']);
    // com o link dá para pôr outra senha e tomar a conta: o do dono, só ele mesmo gera
    if (alvo.id !== quem.id) protegerDono(alvo);
    b.rodar(
      `INSERT INTO links_de_senha (hash, usuario_id, expira_em, criado_por) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT (usuario_id) DO UPDATE SET hash = ?1, expira_em = ?3, criado_por = ?4`,
      sha256(codigo).toString('base64url'),
      alvo.id,
      expiraEm,
      quem.id,
    );
    b.anotar('gerou_link_senha', { quem: quem.nome, alvo: alvo.nome, pais: pais(c) });
  });
  // depois do "#" o navegador não manda para servidor nenhum: o código não fica em registro de acesso
  const resposta: RespostaLinkDeSenha = { caminho: `/nova-senha#${codigo}`, expiraEm };
  return c.json(resposta, 201);
}

const POR_PAGINA = 100;

export function lerRegistro(b: Banco, antes: number | null): RespostaRegistro {
  const linhas = b.todos<{ id: number; quando: number; tipo: TipoDeEvento; quem: string | null; alvo: string | null; pais: string | null; detalhe: string | null }>(
    `SELECT * FROM (SELECT * FROM registro WHERE id < ?1 ORDER BY id DESC LIMIT ?2)
     UNION ALL SELECT * FROM (SELECT * FROM registro_a_parte WHERE id < ?1 ORDER BY id DESC LIMIT ?2)
     ORDER BY id DESC LIMIT ?2`,
    antes ?? Number.MAX_SAFE_INTEGER,
    POR_PAGINA,
  );
  const eventos = linhas.map((l): EventoDoRegistro => ({ ...l, detalhe: l.detalhe ? (JSON.parse(l.detalhe) as EventoDoRegistro['detalhe']) : null }));
  return { eventos, proximo: eventos.length === POR_PAGINA ? eventos.at(-1)!.id : null };
}
