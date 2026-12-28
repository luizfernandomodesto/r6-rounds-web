import { MAXIMO_DO_JOGADOR, type Pessoa } from '../shared/contrato';
import { type Anexo, daComissao, ehDia, type Goal, type LadoDoGoal, LADOS_DO_GOAL, MAXIMO_DO_GOAL, type Progresso, PROGRESSOS, type RespostaDoGoal, type RespostaGoals } from '../shared/goals';
import { limparJogador } from './administracao';
import { apagarArquivos, prenderAnexo, soltarDoGoal } from './anexos';
import type { Banco } from './banco';
import { sortear } from './cripto';
import { type Contexto, lerCampos, pais, Recusa } from './pedido';
import { exigirSessao } from './sessoes';
import { type DeQuemE, exigirGoals, goalsAVista } from './visao';

/** Um teto alto, só para ninguém encher o banco. */
const MAXIMO_DE_GOALS = 500;
/** De cada Player: um só não gasta o lugar de todos. */
const MAXIMO_DO_PLAYER = 100;
/** No formulário, "nenhum": o time em vez de um jogador, sem prazo, sem anexo. */
const NENHUM = '-';
/** Como o time aparece no registro. */
const TIME = 'Team';

interface LinhaDoGoal extends Record<string, string | number | null> {
  id: string;
  jogador: string | null;
  privado: number;
  lado: LadoDoGoal;
  texto: string;
  prazo: string | null;
  progresso: Progresso;
  criado_em: number;
  criado_por: string;
  /** A conta que criou; null = goal de antes de ela ser guardada, quando só Staff e administradores criavam. */
  dono: string | null;
  criador_player: string | null;
  feito_em: number | null;
  anexo: string | null;
  tipo: Anexo['tipo'] | null;
  nome: string | null;
  tamanho: number | null;
}

const LER = `SELECT g.*, a.id AS anexo, a.tipo, a.nome, a.tamanho, COALESCE(u.jogador, u.nome) AS criador_player
  FROM goals g LEFT JOIN anexos a ON a.goal_id = g.id
  LEFT JOIN usuarios u ON u.id = g.dono AND u.estado = 'aceito' AND u.papel = 'usuario' AND u.funcao = 'player'`;

const deQuemE = (l: LinhaDoGoal): DeQuemE => ({ jogador: l.jogador, privado: l.privado === 1, dono: l.dono });

const montar = (l: LinhaDoGoal, quem: Pessoa): Goal => ({
  id: l.id,
  jogador: l.jogador,
  privado: l.privado === 1,
  lado: l.lado,
  texto: l.texto,
  prazo: l.prazo,
  progresso: l.progresso,
  anexo: l.anexo === null ? null : { id: l.anexo, tipo: l.tipo!, nome: l.nome!, tamanho: l.tamanho! },
  criadoEm: l.criado_em,
  criadoPor: l.criado_por,
  criadorPlayer: l.criador_player,
  feitoEm: l.feito_em,
  mexe: daComissao(quem.papel) || l.dono === quem.id,
});

/** Só os que esta conta vê, do mais novo para o mais velho. */
export function listarGoals(b: Banco, c: Contexto): Response {
  const { pessoa } = exigirSessao(b, c);
  const ve = goalsAVista(b, pessoa);
  const resposta: RespostaGoals = { goals: b.todos<LinhaDoGoal>(`${LER} ORDER BY g.criado_em DESC, g.rowid DESC`).filter((l) => ve(deQuemE(l))).map((l) => montar(l, pessoa)) };
  return c.json(resposta);
}

/** O goal, se existe e esta pessoa vê. O que ela não vê é igual ao que não existe. */
function acharGoal(b: Banco, quem: Pessoa, id: string): Goal {
  const linha = b.um<LinhaDoGoal>(`${LER} WHERE g.id = ?`, id);
  if (!linha || !goalsAVista(b, quem)(deQuemE(linha))) throw new Recusa('nao_existe');
  return montar(linha, quem);
}

/** O goal, se esta pessoa pode mexer nele: Staff, administradores e quem criou. */
function acharParaMexer(b: Banco, quem: Pessoa, id: string): Goal {
  const goal = acharGoal(b, quem, id);
  if (!goal.mexe) throw new Recusa('so_comissao');
  return goal;
}

const daLista = <T extends string>(lista: readonly T[], valor: string, campo: string): T => {
  const achado = lista.find((x) => x === valor);
  if (achado === undefined) throw new Recusa('campo_invalido', { campo });
  return achado;
};

/** Espaços juntos, no máximo uma quebra de linha seguida e nada que não se vê (o que liga as partes de um emoji fica). */
function limparTexto(texto: string): string {
  const limpo = texto
    .normalize('NFC')
    .replace(/\r\n?|[\p{Zl}\p{Zp}]/gu, '\n')
    .replace(/[^\P{C}\n\u200d]|[^\S\n]/gu, ' ')
    .replace(/ {2,}/g, ' ')
    .replace(/ ?\n[ \n]*/g, '\n')
    .trim();
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(limpo) || limpo.length > MAXIMO_DO_GOAL) throw new Recusa('campo_invalido', { campo: 'texto' });
  return limpo;
}

/** O que se escreve na janela de criar e editar. O nome do jogador é o da planilha, que o servidor não lê para conferir. */
type Escrito = Pick<Goal, 'jogador' | 'lado' | 'texto' | 'prazo'> & { anexo: string | null; /** null = não veio: página aberta antes de o campo existir. */ privado: boolean | null };
const NAO_VEIO = '?';

async function lerEscrito(c: Contexto): Promise<Escrito> {
  const campos = await lerCampos(c, { jogador: MAXIMO_DO_JOGADOR * 2, privado: 3, lado: 10, texto: MAXIMO_DO_GOAL * 4, prazo: 10, anexo: 40 }, { privado: NAO_VEIO });
  if (campos.prazo !== NENHUM && !ehDia(campos.prazo)) throw new Recusa('campo_invalido', { campo: 'prazo' });
  const jogador = campos.jogador === NENHUM ? null : limparJogador(campos.jogador);
  const privado = campos.privado === NAO_VEIO ? null : daLista(['sim', 'nao'], campos.privado, 'privado') === 'sim';
  // o do time é de todos: não há de quem esconder
  if (privado && jogador === null) throw new Recusa('campo_invalido', { campo: 'privado' });
  return {
    jogador,
    privado,
    lado: daLista(LADOS_DO_GOAL, campos.lado, 'lado'),
    texto: limparTexto(campos.texto),
    prazo: campos.prazo === NENHUM ? null : campos.prazo,
    anexo: campos.anexo === NENHUM ? null : campos.anexo,
  };
}

/** Ninguém cria goal, nem passa um para um jogador, que depois não veria. */
function exigirQueVeja(b: Banco, quem: Pessoa, { jogador }: Escrito): void {
  if (!goalsAVista(b, quem)({ jogador, privado: false, dono: quem.id })) throw new Recusa('campo_invalido', { campo: 'jogador' });
}

export async function criarGoal(b: Banco, c: Contexto): Promise<Response> {
  const escrito = await lerEscrito(c);
  const novo = { ...escrito, privado: escrito.privado ?? false };
  const id = sortear(12);
  const goal = b.transacao(() => {
    const quem = exigirGoals(b, c);
    exigirQueVeja(b, quem, novo);
    const { n, dele } = b.um<{ n: number; dele: number }>('SELECT COUNT(*) AS n, COUNT(CASE WHEN dono = ? THEN 1 END) AS dele FROM goals', quem.id)!;
    if (n >= MAXIMO_DE_GOALS || (dele >= MAXIMO_DO_PLAYER && !daComissao(quem.papel))) throw new Recusa('goals_demais');
    b.rodar(
      "INSERT INTO goals (id, jogador, privado, lado, texto, prazo, progresso, criado_em, criado_por, dono) VALUES (?, ?, ?, ?, ?, ?, 'novo', ?, ?, ?)",
      id, novo.jogador, Number(novo.privado), novo.lado, novo.texto, novo.prazo, b.agora(), quem.nome, quem.id,
    );
    if (novo.anexo !== null) prenderAnexo(b, quem, novo.anexo, id);
    b.anotar('criou_goal', { quem: quem.nome, alvo: novo.jogador ?? TIME, pais: pais(c) });
    return acharGoal(b, quem, id);
  });
  const resposta: RespostaDoGoal = { goal };
  return c.json(resposta, 201);
}

/** O mesmo anexo continua, outro entra no lugar, "-" tira. O progresso não passa por aqui. */
export async function mudarGoal(b: Banco, c: Contexto, id: string): Promise<Response> {
  const escrito = await lerEscrito(c);
  const { goal, saem } = b.transacao(() => {
    const quem = exigirGoals(b, c);
    const antes = acharParaMexer(b, quem, id);
    const novo = { ...escrito, privado: escrito.privado ?? (antes.privado && escrito.jogador !== null) };
    exigirQueVeja(b, quem, novo);
    const outroAnexo = novo.anexo !== (antes.anexo?.id ?? null);
    if (!outroAnexo && (['jogador', 'privado', 'lado', 'texto', 'prazo'] as const).every((campo) => novo[campo] === antes[campo])) return { goal: antes, saem: [] };
    const saindo = outroAnexo ? soltarDoGoal(b, id) : [];
    if (outroAnexo && novo.anexo !== null) prenderAnexo(b, quem, novo.anexo, id);
    b.rodar('UPDATE goals SET jogador = ?, privado = ?, lado = ?, texto = ?, prazo = ? WHERE id = ?', novo.jogador, Number(novo.privado), novo.lado, novo.texto, novo.prazo, id);
    b.anotar('mudou_goal', { quem: quem.nome, alvo: novo.jogador ?? TIME, pais: pais(c) });
    return { goal: acharGoal(b, quem, id), saem: saindo };
  });
  await apagarArquivos(b, saem);
  const resposta: RespostaDoGoal = { goal };
  return c.json(resposta);
}

export async function mudarProgresso(b: Banco, c: Contexto, id: string): Promise<Response> {
  const progresso = daLista(PROGRESSOS, (await lerCampos(c, { progresso: 10 })).progresso, 'progresso');
  const goal = b.transacao(() => {
    const quem = exigirGoals(b, c);
    const antes = acharParaMexer(b, quem, id);
    if (antes.progresso === progresso) return antes;
    b.rodar('UPDATE goals SET progresso = ?, feito_em = ? WHERE id = ?', progresso, progresso === 'feito' ? b.agora() : null, id);
    b.anotar('mudou_goal', { quem: quem.nome, alvo: antes.jogador ?? TIME, pais: pais(c) });
    return acharGoal(b, quem, id);
  });
  const resposta: RespostaDoGoal = { goal };
  return c.json(resposta);
}

export async function apagarGoal(b: Banco, c: Contexto, id: string): Promise<Response> {
  const saem = b.transacao(() => {
    const quem = exigirGoals(b, c);
    const goal = acharParaMexer(b, quem, id);
    const saindo = soltarDoGoal(b, id);
    b.rodar('DELETE FROM goals WHERE id = ?', id);
    b.anotar('apagou_goal', { quem: quem.nome, alvo: goal.jogador ?? TIME, pais: pais(c) });
    return saindo;
  });
  await apagarArquivos(b, saem);
  return c.json({ ok: true });
}
