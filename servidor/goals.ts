import { MAXIMO_DO_JOGADOR, type Pessoa } from '../shared/contrato';
import { type Anexo, ehDia, type Goal, type LadoDoGoal, LADOS_DO_GOAL, MAXIMO_DO_GOAL, type Progresso, PROGRESSOS, type RespostaDoGoal, type RespostaGoals } from '../shared/goals';
import { limparJogador } from './administracao';
import { apagarArquivos, prenderAnexo, soltarDoGoal } from './anexos';
import type { Banco } from './banco';
import { sortear } from './cripto';
import { type Contexto, lerCampos, pais, Recusa } from './pedido';
import { exigirSessao } from './sessoes';
import { exigirComissao, goalsAVista } from './visao';

/** Um teto alto, só para ninguém encher o banco. */
const MAXIMO_DE_GOALS = 500;
/** No formulário, "nenhum": o time em vez de um jogador, sem prazo, sem anexo. */
const NENHUM = '-';
/** Como o time aparece no registro. */
const TIME = 'Team';

interface LinhaDoGoal extends Record<string, string | number | null> {
  id: string;
  jogador: string | null;
  lado: LadoDoGoal;
  texto: string;
  prazo: string | null;
  progresso: Progresso;
  criado_em: number;
  criado_por: string;
  feito_em: number | null;
  anexo: string | null;
  tipo: Anexo['tipo'] | null;
  nome: string | null;
  tamanho: number | null;
}

const LER = `SELECT g.*, a.id AS anexo, a.tipo, a.nome, a.tamanho FROM goals g LEFT JOIN anexos a ON a.goal_id = g.id`;

const montar = (l: LinhaDoGoal): Goal => ({
  id: l.id,
  jogador: l.jogador,
  lado: l.lado,
  texto: l.texto,
  prazo: l.prazo,
  progresso: l.progresso,
  anexo: l.anexo === null ? null : { id: l.anexo, tipo: l.tipo!, nome: l.nome!, tamanho: l.tamanho! },
  criadoEm: l.criado_em,
  criadoPor: l.criado_por,
  feitoEm: l.feito_em,
});

/** Só os que esta conta vê, do mais novo para o mais velho. */
export function listarGoals(b: Banco, c: Contexto): Response {
  const ve = goalsAVista(b, exigirSessao(b, c).pessoa);
  const resposta: RespostaGoals = { goals: b.todos<LinhaDoGoal>(`${LER} ORDER BY g.criado_em DESC, g.rowid DESC`).filter((l) => ve(l.jogador)).map(montar) };
  return c.json(resposta);
}

/** O goal, se existe e esta pessoa vê. O que ela não vê é igual ao que não existe. */
function acharGoal(b: Banco, quem: Pessoa, id: string): Goal {
  const linha = b.um<LinhaDoGoal>(`${LER} WHERE g.id = ?`, id);
  if (!linha || !goalsAVista(b, quem)(linha.jogador)) throw new Recusa('nao_existe');
  return montar(linha);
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
type Escrito = Pick<Goal, 'jogador' | 'lado' | 'texto' | 'prazo'> & { anexo: string | null };

async function lerEscrito(c: Contexto): Promise<Escrito> {
  const campos = await lerCampos(c, { jogador: MAXIMO_DO_JOGADOR * 2, lado: 10, texto: MAXIMO_DO_GOAL * 4, prazo: 10, anexo: 40 });
  if (campos.prazo !== NENHUM && !ehDia(campos.prazo)) throw new Recusa('campo_invalido', { campo: 'prazo' });
  return {
    jogador: campos.jogador === NENHUM ? null : limparJogador(campos.jogador),
    lado: daLista(LADOS_DO_GOAL, campos.lado, 'lado'),
    texto: limparTexto(campos.texto),
    prazo: campos.prazo === NENHUM ? null : campos.prazo,
    anexo: campos.anexo === NENHUM ? null : campos.anexo,
  };
}

/** Ninguém cria goal, nem passa um para um jogador, que depois não veria. */
function exigirQueVeja(b: Banco, quem: Pessoa, jogador: string | null): void {
  if (!goalsAVista(b, quem)(jogador)) throw new Recusa('campo_invalido', { campo: 'jogador' });
}

export async function criarGoal(b: Banco, c: Contexto): Promise<Response> {
  const novo = await lerEscrito(c);
  const id = sortear(12);
  const goal = b.transacao(() => {
    const quem = exigirComissao(b, c);
    exigirQueVeja(b, quem, novo.jogador);
    if (b.um<{ n: number }>('SELECT COUNT(*) AS n FROM goals')!.n >= MAXIMO_DE_GOALS) throw new Recusa('sem_espaco');
    b.rodar(
      "INSERT INTO goals (id, jogador, lado, texto, prazo, progresso, criado_em, criado_por) VALUES (?, ?, ?, ?, ?, 'novo', ?, ?)",
      id, novo.jogador, novo.lado, novo.texto, novo.prazo, b.agora(), quem.nome,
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
  const novo = await lerEscrito(c);
  const { goal, saem } = b.transacao(() => {
    const quem = exigirComissao(b, c);
    const antes = acharGoal(b, quem, id);
    exigirQueVeja(b, quem, novo.jogador);
    const outroAnexo = novo.anexo !== (antes.anexo?.id ?? null);
    if (!outroAnexo && (['jogador', 'lado', 'texto', 'prazo'] as const).every((campo) => novo[campo] === antes[campo])) return { goal: antes, saem: [] };
    const saindo = outroAnexo ? soltarDoGoal(b, id) : [];
    if (outroAnexo && novo.anexo !== null) prenderAnexo(b, quem, novo.anexo, id);
    b.rodar('UPDATE goals SET jogador = ?, lado = ?, texto = ?, prazo = ? WHERE id = ?', novo.jogador, novo.lado, novo.texto, novo.prazo, id);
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
    const quem = exigirComissao(b, c);
    const antes = acharGoal(b, quem, id);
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
    const quem = exigirComissao(b, c);
    const goal = acharGoal(b, quem, id);
    const saindo = soltarDoGoal(b, id);
    b.rodar('DELETE FROM goals WHERE id = ?', id);
    b.anotar('apagou_goal', { quem: quem.nome, alvo: goal.jogador ?? TIME, pais: pais(c) });
    return saindo;
  });
  await apagarArquivos(b, saem);
  return c.json({ ok: true });
}
