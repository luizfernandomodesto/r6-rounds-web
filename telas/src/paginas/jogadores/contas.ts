/**
 * O que a tela "Jogadores" mostra, junto num lugar só. As contas são as de shared/painel (as mesmas da planilha onde
 * a planilha as tem); aqui só se escolhe o jogador e se juntam os resultados.
 */
import {
  blocoParaATendencia,
  compararJogadores,
  conversaoDeOpkDoTime,
  desempenhoPorJogo,
  jogadorNoTempo,
  kdDoTime,
  listaDeDuelos,
  MEDIDAS,
  painelAberturas,
  painelGanhosPerdidos,
  painelOperadores,
  painelSituacao,
  perfilDoJogador,
  posicaoDoJogador,
  roundsDaAnalise,
  type Medida,
} from '../../../../shared/painel/src/analises/index.ts';
import { painelIndividualStats, painelRelogio, ratingDoTime, type Dados, type FiltroBase, type GrupoIndividual, type PainelIndividualStats } from '../../../../shared/painel/src/index.ts';
import { type Ordem, ordenarLinhas } from '../../componentes/ordem';
import { TODOS_OS_JOGADORES } from '../../nucleo/destinos';

export type LadoDaTela = '' | 'atk' | 'def';

/**
 * Quem a tela mostra: o do endereço, senão o jogador ligado à conta (só o administrador liga), senão o último
 * escolhido neste aparelho. Nenhum: a tabela com todos; se esta conta não vê a tabela, null, e a tela pede para escolher.
 */
export function escolherJogador(
  dados: Dados,
  pedido: string,
  ligado: string | null,
  lembrado: string | null,
  temTodos: boolean,
): number | typeof TODOS_OS_JOGADORES | null {
  for (const nome of [pedido, ligado, lembrado]) {
    if (temTodos && nome === TODOS_OS_JOGADORES) return TODOS_OS_JOGADORES;
    const p = posicaoDoJogador(dados, nome);
    if (p !== null && p >= 0) return p;
  }
  return temTodos ? TODOS_OS_JOGADORES : null;
}

/** Parte das kills, mortes etc. de um jogador no total. */
export const parteDe = (n: number, total: number): number => (total ? n / total : 0);

/** A média, entre quem jogou, de um número de cada jogador (é a "média do time" que a planilha não tem pronta). */
function mediaDe(valores: readonly (number | null)[]): number | null {
  const com = valores.filter((v): v is number => v !== null);
  return com.length ? com.reduce((s, v) => s + v, 0) / com.length : null;
}

export interface Eixo {
  medida: Medida;
  /** De 0 a 1 (1 = o melhor do time). */
  valor: number;
  media: number;
  numero: number | null;
  numeroDaMedia: number | null;
}

export function contasDoJogador(dados: Dados, filtro: FiltroBase, lado: LadoDaTela, p: number, painel: PainelIndividualStats = painelIndividualStats(dados, filtro)) {
  const nome = dados.jogadores[p]!.nome;
  const comLado = { ...filtro, lado };
  const chave = lado || 'geral';
  const grupo = painel.total[chave];
  const linha = grupo.jogadores[p]!;
  const perfil = perfilDoJogador(dados, nome, comLado)!;
  const tempo = desempenhoPorJogo(dados, comLado, nome);

  const comparados = compararJogadores(grupo);
  const eu = comparados[p]!;
  // com o que o jogador é comparado: a média entre os jogadores e, na OPK Conversion, a do time inteiro (a da tabela de "All")
  const doTime = (medida: Medida) => (medida === 'duelos' ? conversaoDeOpkDoTime(grupo.jogadores) : mediaDe(comparados.map((c) => c.valores[medida])));
  const eixos: Eixo[] = MEDIDAS.map((medida) => {
    const numeroDaMedia = doTime(medida);
    const maior = Math.max(0, ...comparados.map((c) => c.valores[medida] ?? 0));
    return {
      medida,
      valor: eu.escala[medida] ?? 0,
      media: numeroDaMedia !== null && maior ? numeroDaMedia / maior : 0,
      numero: eu.valores[medida],
      numeroDaMedia,
    };
  });

  const aberturas = painelAberturas(dados, comLado);
  const minhas = aberturas.jogadores[p]!;
  const comHora = minhas.relogioDoOpk.quantos + minhas.relogioDoOpd.quantos;
  const relogioDoDuelo = comHora
    ? { rounds: comHora, media: ((minhas.relogioDoOpk.media ?? 0) * minhas.relogioDoOpk.quantos + (minhas.relogioDoOpd.media ?? 0) * minhas.relogioDoOpd.quantos) / comHora }
    : null;

  const relogio = painelRelogio(dados, comLado);
  const ganhos = painelGanhosPerdidos(dados, comLado);
  const situacao = painelSituacao(dados, comLado);

  // as tendências das tags: as três no mesmo passo, o do período inteiro
  const passo = blocoParaATendencia(roundsDaAnalise(dados, filtro).flatMap((i) => dados.rounds[i]!.dia ?? []));
  const noTempo = (doLado: LadoDaTela) => jogadorNoTempo(dados, { ...filtro, lado: doLado }, nome, passo);
  const blocos = noTempo(lado);
  const winrates = (qual: 'comOpk' | 'comOpd') => blocos.flatMap(({ [qual]: { w, l } }) => (w + l ? w / (w + l) : []));
  /** O Rating dele num lado, seja qual for o lado do filtro; null = nenhum round com kills. */
  const doLado = (qual: 'atk' | 'def') => {
    const { roundsComKills, jogadores } = painel.total[qual];
    return { rating: roundsComKills ? jogadores[p]!.rating : null, time: ratingDoTime(jogadores), tendencia: noTempo(qual).flatMap((x) => x.rating ?? []) };
  };

  return {
    p,
    nome,
    lado,
    rounds: grupo.rounds,
    roundsComKills: grupo.roundsComKills,
    linha,
    /** Só os rounds com kills preenchidas contam, como na sobrevivência: um round em branco não é um round com 0 kills. */
    /** Plants e desativações do time todo. */
    objetivosDoTime: grupo.jogadores.reduce((s, l) => s + l.objetivos, 0),
    perfil,
    /** O time, para as setas do cartão grande: o mesmo que a comparação marca (no K/D, as kills de todos pelas mortes de todos). */
    medias: { rating: doTime('rating'), kd: kdDoTime(grupo), kpr: doTime('kpr'), kost: doTime('kost'), srv: doTime('srv'), duelos: doTime('duelos') },
    tempo,
    eixos,
    aberturas: minhas,
    lados: { atk: doLado('atk'), def: doLado('def') },
    /** `passo`: de quantos em quantos dias; `comOpk` e `comOpd`: o winrate dos rounds com o OPK e com o OPD dele, em cada bloco com algum. */
    noTempo: { passo, comOpk: winrates('comOpk'), comOpd: winrates('comOpd') },
    relogioDoDuelo,
    relogio: { painel: relogio, meu: relogio.jogadores[p]! },
    ganhos: ganhos.jogadores[p]!,
    situacao: { painel: situacao, meu: situacao.jogadores[p]! },
    operadores: painelOperadores(dados, comLado, nome),
    /** As kills e mortes dele, da mais nova para a mais antiga. */
    duelos: listaDeDuelos(dados, { ...comLado, jogador: nome }),
  };
}

export type ContasDoJogador = ReturnType<typeof contasDoJogador>;

/** Os três Ratings de cada mapa na lista, na ordem das colunas. */
export const LADOS_DO_RATING = ['atk', 'def', 'geral'] as const;
export type LadoDoRating = (typeof LADOS_DO_RATING)[number];

/** O Rating dele num mapa, num lado ou nos dois; null = nenhum round com kills preenchidas. `time` é a média dos jogadores ali. */
export interface RatingNoMapa {
  rating: number | null;
  time: number;
}

export interface MapaDoJogador extends Record<LadoDoRating, RatingNoMapa> {
  mapa: string;
}

/** O Rating dele em cada mapa, no ataque, na defesa e no total, seja qual for o lado do filtro. Mapa sem kills preenchidas não entra. */
export function mapasDoJogador(dados: Dados, filtro: FiltroBase, p: number, painel: PainelIndividualStats = painelIndividualStats(dados, filtro)): MapaDoJogador[] {
  const de = ({ roundsComKills, jogadores }: GrupoIndividual): RatingNoMapa => ({ rating: roundsComKills ? jogadores[p]!.rating : null, time: ratingDoTime(jogadores) });
  return painel.mapas
    .filter((m) => m.geral.roundsComKills > 0)
    .map((m) => ({ mapa: m.mapa ?? '', atk: de(m.atk), def: de(m.def), geral: de(m.geral) }));
}

/** As setas do Rating por mapa (pedido do analista): o nome e cada um dos três Ratings. */
export const SETAS_DO_RATING = ['mapa', ...LADOS_DO_RATING] as const;

/** Como a lista começa: do maior Rating para o menor, no total ou no lado do filtro. */
export const maiorRating = (lado: LadoDaTela): Ordem => ({ id: lado || 'geral', sentido: 'descending' });

/** Os mapas pelo nome ou por um dos Ratings. No empate, o de maior Rating no total vem antes; quem não tem o Rating da coluna fica no fim nos dois sentidos. */
export function ordenarPorRating(mapas: readonly MapaDoJogador[], { id, sentido }: Ordem): MapaDoJogador[] {
  const base = [...mapas].sort((a, b) => b.geral.rating! - a.geral.rating! || a.mapa.localeCompare(b.mapa));
  const qual = LADOS_DO_RATING.find((x) => x === id);
  return ordenarLinhas(base, (m) => (qual ? m[qual].rating : m.mapa), sentido);
}
