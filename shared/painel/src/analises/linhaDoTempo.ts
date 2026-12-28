/**
 * A linha do tempo de cada round: as nossas kills, as nossas mortes e os plants em ordem, com quantos
 * estavam vivos de cada lado antes de cada um.
 *
 * Ordem: antes do plant o relógio conta para baixo (2:40 vem antes de 0:30); depois do plant vale o tempo
 * desde o plant, que conta para cima. No mesmo segundo, desempata o momento do link do vídeo, quando todas
 * as linhas daquele segundo têm um; a ordem das linhas da aba não serve (linhas preenchidas à mão ficam fora
 * de ordem). Sem desempate, o que dependeria da ordem fica vazio.
 *
 * Vivos: só existem as NOSSAS kills e mortes. Nosso time = 5 - mortes antes; o outro = 5 - kills nossas antes.
 * O que isso não vê: morte do outro lado sem kill nossa (fogo amigo deles, queda, suicídio) e saída de jogador,
 * que deixam o outro time com um a mais do que o real; do nosso lado, saída de jogador sem morte marcada.
 * Quando o resultado do round não fecha com a conta, o round inteiro fica marcado como incerto.
 */
import type { Dados, Round, TipoDeEvento } from '../tipos.ts';
import { eventosPorRound, oponenteDe, oponenteNaoLido, temKills, videoDoLink } from './selecao.ts';
import { POR_TIME, type MotivoDeDuvida, type Situacao3 } from './tipos.ts';

export interface LanceDoRound {
  /** Posição em `dados.eventos`. */
  evento: number;
  tipo: TipoDeEvento;
  /** Posição em `dados.jogadores`; no plant deles (ou sem nome), null. */
  jogador: number | null;
  quem: string;
  /** Quem morreu (na kill) ou quem matou (na morte), se a aba tiver a coluna "Opponent". */
  oponente: string | null;
  /** O nome está como "?" na planilha. */
  oponenteNaoLido: boolean;
  relogio: number | null;
  posPlant: number | null;
  url: string;
  /** Vivos logo antes; null = não dá para saber. */
  nos: number | null;
  eles: number | null;
  situacao: Situacao3 | null;
  /** A primeira kill ou morte do round, quando a ordem é certa. */
  primeiro: boolean;
  /** A posição no tempo: números iguais não têm ordem entre si; -1 = o round não tem ordem. */
  grupo: number;
}

export interface LinhaDoTempo {
  /** Posição em `dados.rounds`. */
  round: number;
  /** Em ordem de tempo quando `ordem`; senão, na ordem da aba. */
  lances: LanceDoRound[];
  /** Todas as kills e mortes têm hora, e as horas fazem sentido. */
  ordem: boolean;
  /** As linhas batem com a aba dos rounds e o resultado fecha com os vivos. */
  contagem: boolean;
  motivos: MotivoDeDuvida[];
  /** O relógio na hora do plant; null = sem plant ou sem hora. */
  relogioDoPlant: number | null;
}

const ESTRAGAM_A_CONTA: readonly MotivoDeDuvida[] = [
  'sem-kills', 'sem-eventos', 'kills-desconhecidas', 'contagem-nao-bate', 'mais-de-cinco', 'conta-nao-fecha',
];
const ESTRAGAM_A_ORDEM: readonly MotivoDeDuvida[] = [
  'sem-kills', 'sem-eventos', 'contagem-nao-bate', 'hora-faltando', 'hora-fora-de-ordem',
];

/** As linhas do tempo de vários rounds. `porRound` evita refazer a ligação a cada chamada. */
export function linhasDoTempo(dados: Dados, rounds: readonly number[], porRound = eventosPorRound(dados)): LinhaDoTempo[] {
  return rounds.map((i) => linhaDoTempo(dados, i, porRound[i] ?? []));
}

/** Os motivos de dúvida do round. */
function conferir(
  dados: Dados,
  round: Round,
  duelos: readonly LanceDoRound[],
  temPlant: boolean,
  relogioDoPlant: number | null,
): MotivoDeDuvida[] {
  if (!temKills(round)) return ['sem-kills'];
  const motivos: MotivoDeDuvida[] = [];
  const desconhecidas = round.kills.includes('?');
  if (desconhecidas) motivos.push('kills-desconhecidas');
  const k = round.kills.reduce<number>((s, x) => s + (typeof x === 'number' ? x : 0), 0);
  const m = round.mortes.reduce((s, x) => s + x, 0);

  if (duelos.length === 0 && (k > 0 || m > 0)) motivos.push('sem-eventos');
  else if (!desconhecidas) {
    const kills = dados.jogadores.map(() => 0);
    const mortes = dados.jogadores.map(() => 0);
    let semDono = false;
    for (const l of duelos) {
      if (l.jogador === null) semDono = true;
      else (l.tipo === 'kill' ? kills : mortes)[l.jogador]!++;
    }
    const difere = dados.jogadores.some((_, p) => kills[p] !== (round.kills[p] ?? 0) || mortes[p] !== (round.mortes[p] ?? 0));
    if (semDono || difere) motivos.push('contagem-nao-bate');
  }
  if (k > POR_TIME || m > POR_TIME) motivos.push('mais-de-cinco');

  if (!desconhecidas && round.lado !== null && round.resultado !== null) {
    // O defensor não planta nem o atacante desativa: o lado diz de quem é o plant e o objetivo.
    const nossoPlant = round.lado === 'atk' && (temPlant || round.objetivos.some((o) => o > 0));
    const ganhou = round.resultado === 'W';
    const todosMortos = m >= POR_TIME;
    const matouTodos = k >= POR_TIME;
    if (
      // ganhar sem ninguém vivo só atacando, com o desativador plantado
      (ganhou && todosMortos && !nossoPlant) ||
      // atacando, sem plantar, só se ganha matando os cinco
      (ganhou && round.lado === 'atk' && !nossoPlant && !matouTodos) ||
      // atacante que mata os cinco não perde
      (!ganhou && round.lado === 'atk' && matouTodos)
    ) {
      motivos.push('conta-nao-fecha');
    }
  }

  if (duelos.some((l) => l.relogio === null && l.posPlant === null)) motivos.push('hora-faltando');
  else if (relogioDoPlant !== null && duelos.some((l) => l.relogio !== null && l.relogio < relogioDoPlant)) {
    motivos.push('hora-fora-de-ordem');
  }
  return motivos;
}

/** `eventos` = posições em `dados.eventos` das linhas deste round. */
export function linhaDoTempo(dados: Dados, i: number, eventos: readonly number[] = eventosPorRound(dados)[i] ?? []): LinhaDoTempo {
  const round = dados.rounds[i] as Round;
  const doRound = videoDoLink(round.url);
  const lances = eventos.map((n) => {
    const e = dados.eventos[n]!;
    const video = videoDoLink(e.url);
    const lance: LanceDoRound = {
      evento: n,
      tipo: e.tipo,
      jogador: e.jogador,
      quem: e.quem,
      oponente: oponenteDe(e),
      oponenteNaoLido: oponenteNaoLido(e),
      relogio: e.posPlant === null ? e.relogio : null,
      posPlant: e.posPlant,
      url: e.url,
      nos: null,
      eles: null,
      situacao: null,
      primeiro: false,
      grupo: -1,
    };
    // O link do começo do round não diz nada sobre o momento da kill.
    const momento = video && !(doRound && video.video === doRound.video && video.t === doRound.t) ? video.t : null;
    return { lance, momento, linha: e.linha };
  });
  const duelos = lances.filter((x) => x.lance.tipo !== 'plant');
  const plants = lances.filter((x) => x.lance.tipo === 'plant');
  const relogioDoPlant = plants.find((x) => x.lance.relogio !== null)?.lance.relogio ?? null;

  const motivos = conferir(dados, round, duelos.map((x) => x.lance), plants.length > 0, relogioDoPlant);
  const contagem = !motivos.some((m) => ESTRAGAM_A_CONTA.includes(m));
  const ordem = !motivos.some((m) => ESTRAGAM_A_ORDEM.includes(m));
  const base = { round: i, ordem, contagem, motivos, relogioDoPlant };
  if (!ordem) return { ...base, lances: lances.map((x) => x.lance) };

  // Fase 0 = antes do plant (relógio desce); fase 1 = depois (o tempo sobe). Plant sem hora vai entre as duas.
  const fase = (l: LanceDoRound): number => (l.posPlant !== null ? 2 : l.relogio !== null ? 0 : 1);
  const tempo = (l: LanceDoRound): number => (l.posPlant !== null ? l.posPlant : l.relogio !== null ? -l.relogio : 0);
  const segundo = (l: LanceDoRound): string => `${fase(l)}:${tempo(l)}`;
  // O momento do link só desempata um segundo se todas as kills e mortes dele tiverem um.
  const semMomento = new Set(duelos.filter((x) => x.momento === null).map((x) => segundo(x.lance)));
  const desempate = (x: (typeof lances)[number]): number => (semMomento.has(segundo(x.lance)) ? 0 : (x.momento ?? 0));
  lances.sort(
    (a, b) =>
      fase(a.lance) - fase(b.lance) ||
      tempo(a.lance) - tempo(b.lance) ||
      Number(a.lance.tipo === 'plant') - Number(b.lance.tipo === 'plant') ||
      desempate(a) - desempate(b) ||
      a.linha - b.linha,
  );

  // Grupos que não dá para pôr em ordem entre si: mesmo segundo e mesmo desempate.
  const grupos: (typeof lances)[] = [];
  let anterior = '';
  for (const x of lances) {
    const k = x.lance.tipo === 'plant' ? `p${x.linha}` : `${segundo(x.lance)}:${desempate(x)}`;
    if (k !== anterior) grupos.push([]);
    grupos.at(-1)!.push(x);
    anterior = k;
  }

  let mortes = 0;
  let kills = 0;
  let primeiro = true;
  for (const [numero, grupo] of grupos.entries()) {
    for (const { lance } of grupo) lance.grupo = numero;
    const a = grupo.filter((x) => x.lance.tipo === 'kill').length;
    const d = grupo.filter((x) => x.lance.tipo === 'morte').length;
    // Várias linhas de um jogador só, do mesmo tipo: a ordem entre elas não muda nada para ninguém.
    const tantoFaz = (a === 0 || d === 0) && new Set(grupo.map((x) => x.lance.jogador)).size === 1;
    const nosAntes = POR_TIME - mortes;
    const elesAntes = POR_TIME - kills;
    for (const { lance } of grupo) {
      if (contagem) {
        if (tantoFaz || lance.tipo === 'plant') anotarVivos(lance, POR_TIME - mortes, POR_TIME - kills, 0, 0);
        // Quantos do grupo podem ter vindo antes deste lance: até `j` mortes nossas e `i` kills nossas.
        else anotarVivos(lance, nosAntes, elesAntes, lance.tipo === 'morte' ? d - 1 : d, lance.tipo === 'kill' ? a - 1 : a);
      }
      if (lance.tipo === 'plant') continue;
      if (primeiro && a + d === 1) lance.primeiro = true;
      if (lance.tipo === 'kill') kills++;
      else mortes++;
    }
    if (a + d > 0) primeiro = false;
  }
  return { ...base, lances: lances.map((x) => x.lance) };
}

/**
 * Antes do lance, o nosso time tinha de `nos - j` a `nos` vivos e o outro de `eles - i` a `eles`.
 * A situação só é anotada se for a mesma em todos esses casos; os números, só se forem um só.
 */
function anotarVivos(lance: LanceDoRound, nos: number, eles: number, j: number, i: number): void {
  const menor = nos - j - eles;
  const maior = nos - (eles - i);
  if (menor > 0) lance.situacao = 'vantagem';
  else if (maior < 0) lance.situacao = 'desvantagem';
  else if (menor === 0 && maior === 0) lance.situacao = 'igual';
  else return;
  if (j === 0 && i === 0) {
    lance.nos = nos;
    lance.eles = eles;
  }
}
