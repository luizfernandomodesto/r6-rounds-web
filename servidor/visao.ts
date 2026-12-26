import { gunzipSync, gzipSync } from 'node:zlib';
import { cortarRemessa, nomeDoCorte } from '../shared/corte';
import { type Papel, type PapelDoPedido, PAPEIS_DO_PEDIDO, type Pessoa, type Remessa, type RespostaVisao } from '../shared/contrato';
import { mesmoJogador, mexeEmGoals } from '../shared/goals';
import { comMudanca, ehItem, estaAVista, type Item, type Parte, partesAVista } from '../shared/visao';
import type { Banco } from './banco';
import { type Contexto, lerCampos, pais, Recusa } from './pedido';
import { exigirAdministrador, exigirSessao } from './sessoes';

/** O que este tipo de conta não vê. O administrador vê tudo. Item que o site não tem mais fica de fora. */
export function escondidosDe(b: Banco, papel: Papel): Item[] {
  if (papel === 'admin') return [];
  return b.todos<{ item: string }>('SELECT item FROM escondidos WHERE papel = ? ORDER BY item', papel).map((l) => l.item).filter(ehItem);
}

export const lerVisao = (b: Banco): RespostaVisao => ({ escondidos: { player: escondidosDe(b, 'player'), staff: escondidosDe(b, 'staff') } });

const NOME: Record<PapelDoPedido, string> = { player: 'Player', staff: 'Staff' };

/** Esconde ou mostra uma tela ou um quadrado para um tipo de conta. Vale na hora; repetir não muda nada. */
export async function mudarVisao(b: Banco, c: Contexto, esconder: boolean): Promise<Response> {
  const { papel, item } = await lerCampos(c, { papel: 10, item: 60 });
  if (!(PAPEIS_DO_PEDIDO as readonly string[]).includes(papel)) throw new Recusa('campo_invalido', { campo: 'papel' });
  if (!ehItem(item)) throw new Recusa('campo_invalido', { campo: 'item' });
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const antes = new Set(escondidosDe(b, papel as PapelDoPedido));
    const depois = comMudanca(antes, item, esconder);
    const saem = [...antes].filter((i) => !depois.has(i));
    const entram = [...depois].filter((i) => !antes.has(i));
    if (saem.length + entram.length === 0) return;
    for (const i of saem) b.rodar('DELETE FROM escondidos WHERE papel = ? AND item = ?', papel, i);
    for (const i of entram) b.rodar('INSERT INTO escondidos (papel, item) VALUES (?, ?)', papel, i);
    b.anotar(esconder ? 'escondeu' : 'mostrou', { quem: quem.nome, alvo: NOME[papel as PapelDoPedido], pais: pais(c), detalhe: { item } });
  });
  return c.json(lerVisao(b));
}

/** Os dados de um tipo de conta: a versão muda com a planilha e com o que ele pode ver. */
export interface Corte {
  nome: string;
  partes: ReadonlySet<Parte>;
}

/** null = a remessa vai inteira, do jeito que veio. */
export function corteDe(b: Banco, papel: Papel): Corte | null {
  if (papel === 'admin') return null;
  const partes = partesAVista(new Set(escondidosDe(b, papel)));
  const nome = nomeDoCorte(partes);
  return nome === '' ? null : { nome, partes };
}

export const versaoDoCorte = (versao: string, corte: Corte | null): string => (corte ? `${versao}-${corte.nome}` : versao);

/** Os últimos cortes feitos, na memória: abrir, cortar e fechar a remessa leva uma fração de segundo, e o time todo pede o mesmo. */
const GUARDADOS = 4;
const prontos = new Map<string, Uint8Array>();

/** A remessa sem o que este tipo de conta não vê, comprimida. */
export function cortada(versao: string, corte: Corte, inteira: () => Uint8Array): Uint8Array {
  const chave = versaoDoCorte(versao, corte);
  const guardada = prontos.get(chave);
  if (guardada) return guardada;
  const remessa = JSON.parse(gunzipSync(inteira()).toString('utf8')) as Remessa;
  const pronta = new Uint8Array(gzipSync(JSON.stringify(cortarRemessa(remessa, corte.partes))));
  prontos.set(chave, pronta);
  for (const velha of prontos.keys()) if (prontos.size > GUARDADOS) prontos.delete(velha);
  return pronta;
}

// ---------------------------------------------------------------- os goals

/** Quais goals esta pessoa vê, pelo jogador de cada um (null = o time). Vale para ler, para escrever e para o anexo. */
export function goalsAVista(b: Banco, pessoa: Pessoa): (jogador: string | null) => boolean {
  const escondidos = new Set(escondidosDe(b, pessoa.papel));
  const doTime = estaAVista(escondidos, 'goals.time');
  const deJogador = estaAVista(escondidos, 'goals.jogadores');
  const dosOutros = estaAVista(escondidos, 'goals.outros');
  return (jogador) => (jogador === null ? doTime : dosOutros || (deJogador && pessoa.jogador !== null && mesmoJogador(jogador, pessoa.jogador)));
}

const telaDosGoals = (b: Banco, pessoa: Pessoa): boolean => estaAVista(new Set(escondidosDe(b, pessoa.papel)), 'goals');

/** Quem escreve goals: Staff e administradores, com a tela à vista. */
export const daComissao = (b: Banco, pessoa: Pessoa): boolean => mexeEmGoals(pessoa.papel) && telaDosGoals(b, pessoa);

export function exigirComissao(b: Banco, c: Contexto): Pessoa {
  const { pessoa } = exigirSessao(b, c);
  if (!mexeEmGoals(pessoa.papel)) throw new Recusa('so_comissao');
  if (!telaDosGoals(b, pessoa)) throw new Recusa('nao_existe');
  return pessoa;
}
