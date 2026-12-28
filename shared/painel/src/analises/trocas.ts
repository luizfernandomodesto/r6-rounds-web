/**
 * Morte trocada (o "Trade"): um adversário mata o nosso e, em poucos segundos, um companheiro mata esse mesmo adversário.
 *
 * Precisa do nome de quem matou (coluna "Opponent" da aba com a hora das kills) e da hora das duas linhas. Num round sem nenhum nome, ou
 * com "?" no lugar do que faz falta, não há como saber: valer qualquer kill nossa logo depois acertaria só metade das vezes. No mesmo segundo conta como troca: quem matou o nosso
 * ainda estava vivo.
 */
import type { Dados, Round } from '../tipos.ts';
import { linhaDoTempo, type LanceDoRound, type LinhaDoTempo } from './linhaDoTempo.ts';
import { eventosPorRound, temKills } from './selecao.ts';

/** Segundos para a troca valer (7, por escolha do analista). Para mudar, é só aqui. */
export const JANELA_DE_TROCA = 7;

/** O que a aba traz no lugar do nome quando foi um companheiro que matou: não há adversário para trocar. */
const FOGO_AMIGO = 'tk';

export interface TrocasDoRound {
  /** Por morte nossa (posição em `dados.eventos`): trocada ou não; null = não dá para saber. */
  mortes: Map<number, boolean | null>;
  /** Kills nossas que trocaram a morte de um companheiro. */
  kills: Set<number>;
}

/** Segundos entre a morte e a kill que vem depois; null = falta uma hora para saber. */
function entre(morte: LanceDoRound, kill: LanceDoRound, plant: number | null, janela: number): number | null {
  if (morte.posPlant !== null) return kill.posPlant !== null ? kill.posPlant - morte.posPlant : kill.relogio === null ? null : -1;
  if (morte.relogio === null) return null;
  if (kill.posPlant === null) return kill.relogio === null ? null : morte.relogio - kill.relogio;
  if (plant !== null) return morte.relogio - plant + kill.posPlant;
  return kill.posPlant > janela ? janela + 1 : null;
}

export function trocasDoRound(linha: LinhaDoTempo, janela = JANELA_DE_TROCA): TrocasDoRound {
  const mortes = new Map<number, boolean | null>();
  const kills = new Set<number>();
  const temNomes = linha.lances.some((l) => l.oponente !== null);
  for (const morte of linha.lances) {
    if (morte.tipo !== 'morte') continue;
    if (morte.oponenteNaoLido) {
      mortes.set(morte.evento, null);
      continue;
    }
    const quem = morte.oponente?.toLowerCase();
    if (quem === undefined || quem === FOGO_AMIGO) {
      // num round com nomes, a morte sem nome é de quem caiu, se matou ou saiu da partida: ninguém para trocar
      mortes.set(morte.evento, temNomes ? false : null);
      continue;
    }
    let duvida = false;
    const troca = linha.lances.find((kill) => {
      // o próprio morto não se vinga
      if (kill.tipo !== 'kill' || (kill.jogador !== null && kill.jogador === morte.jogador)) return false;
      if (!kill.oponenteNaoLido && kill.oponente?.toLowerCase() !== quem) return false;
      const s = entre(morte, kill, linha.relogioDoPlant, janela);
      const naJanela = s !== null && s >= 0 && s <= janela;
      // sem a hora, ou com a kill de um nome que não foi lido, pode ser a troca ou não
      if (s === null || (naJanela && kill.oponenteNaoLido)) duvida = true;
      return naJanela && !kill.oponenteNaoLido;
    });
    if (troca) kills.add(troca.evento);
    mortes.set(morte.evento, troca ? true : duvida ? null : false);
  }
  return { mortes, kills };
}

export interface MortesTrocadas {
  /** Quantas mortes de cada jogador foram trocadas no round, na ordem de `dados.jogadores`. */
  porJogador: readonly number[];
  /** Quantas mortes de cada um têm resposta, trocadas ou não: é delas que sai a porcentagem. */
  sabidas: readonly number[];
  /** false = o round não tem nome de adversário, ou falta nome ou hora de alguma morte: pode haver troca que não foi vista. */
  completo: boolean;
}

const prontas = new WeakMap<Dados, ReadonlyMap<Round, MortesTrocadas>>();

/** As mortes trocadas de cada round com kills preenchidas. A conta é feita uma vez por dados: os painéis pedem de novo a cada filtro. */
export function mortesTrocadas(dados: Dados): ReadonlyMap<Round, MortesTrocadas> {
  const feita = prontas.get(dados);
  if (feita) return feita;
  const porRound = eventosPorRound(dados);
  const todas = new Map<Round, MortesTrocadas>();
  dados.rounds.forEach((r, i) => {
    if (!temKills(r)) return;
    const linha = linhaDoTempo(dados, i, porRound[i] ?? []);
    const { mortes } = trocasDoRound(linha);
    const porJogador = dados.jogadores.map(() => 0);
    const sabidas = dados.jogadores.map(() => 0);
    for (const l of linha.lances) {
      const trocada = mortes.get(l.evento) ?? null;
      if (l.tipo !== 'morte' || l.jogador === null || trocada === null) continue;
      sabidas[l.jogador]!++;
      if (trocada) porJogador[l.jogador]!++;
    }
    const morreram = r.mortes.reduce((s, m) => s + m, 0);
    // nunca mais trocas do que mortes, mesmo se as duas abas não baterem
    const ateAsMortes = (t: number, n: number) => Math.min(t, r.mortes[n] ?? 0);
    todas.set(r, {
      porJogador: porJogador.map(ateAsMortes),
      sabidas: sabidas.map(ateAsMortes),
      completo: linha.lances.some((l) => l.oponente !== null) && mortes.size >= morreram && ![...mortes.values()].includes(null),
    });
  });
  prontas.set(dados, todas);
  return todas;
}

/**
 * Os dados com menos rounds. As linhas da aba com a hora das kills apontam para a posição do round na lista inteira, e na lista menor cairiam no
 * round errado: as trocas vêm prontas dos dados inteiros. Para as contas que olham os eventos, usar os dados inteiros.
 */
export function comMenosRounds(dados: Dados, fica: (r: Round) => boolean): Dados {
  const menor: Dados = { ...dados, rounds: dados.rounds.filter(fica) };
  prontas.set(menor, mortesTrocadas(dados));
  return menor;
}
