/**
 * O que a tela "Jogadores" mostra, junto num lugar só. As contas são as de shared/painel (as mesmas da planilha onde
 * a planilha as tem); aqui só se escolhe o jogador e se juntam os resultados.
 */
import {
  compararJogadores,
  desempenhoPorJogo,
  kdDoTime,
  listaDeDuelos,
  MEDIDAS,
  painelAberturas,
  painelGanhosPerdidos,
  painelOperadores,
  painelSituacao,
  painelUltimoVivo,
  perfilDoJogador,
  posicaoDoJogador,
  type Medida,
} from '../../../../shared/painel/src/analises/index.ts';
import { painelIndividualStats, painelRelogio, type Dados, type FiltroBase, type PainelIndividualStats } from '../../../../shared/painel/src/index.ts';
import { TODOS_OS_JOGADORES } from '../../nucleo/destinos';

export type LadoDaTela = '' | 'atk' | 'def';

export const lerLado = (texto: string): LadoDaTela => (texto === 'atk' || texto === 'def' ? texto : '');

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
  const eixos: Eixo[] = MEDIDAS.map((medida) => {
    const numeroDaMedia = mediaDe(comparados.map((c) => c.valores[medida]));
    const maior = Math.max(0, ...comparados.map((c) => c.valores[medida] ?? 0));
    return {
      medida,
      valor: eu.escala[medida] ?? 0,
      media: numeroDaMedia !== null && maior ? numeroDaMedia / maior : 0,
      numero: eu.valores[medida],
      numeroDaMedia,
    };
  });
  const duelosDoTime = eixos.find((e) => e.medida === 'duelos')!.numeroDaMedia;

  const aberturas = painelAberturas(dados, comLado);
  const minhas = aberturas.jogadores[p]!;
  const comHora = minhas.relogioDoOpk.quantos + minhas.relogioDoOpd.quantos;
  const relogioDoDuelo = comHora
    ? { rounds: comHora, media: ((minhas.relogioDoOpk.media ?? 0) * minhas.relogioDoOpk.quantos + (minhas.relogioDoOpd.media ?? 0) * minhas.relogioDoOpd.quantos) / comHora }
    : null;

  const relogio = painelRelogio(dados, comLado);
  const ganhos = painelGanhosPerdidos(dados, comLado);
  const situacao = painelSituacao(dados, comLado);
  const ultimo = painelUltimoVivo(dados, comLado);

  return {
    p,
    nome,
    lado,
    rounds: grupo.rounds,
    roundsComKills: grupo.roundsComKills,
    linha,
    /** Só os rounds com kills preenchidas contam, como na sobrevivência: um round em branco não é um round com 0 kills. */
    porRound: { kills: linha.kpr, mortes: parteDe(linha.mortes, grupo.roundsComKills) },
    /** Plants e desativações do time todo. */
    objetivosDoTime: grupo.jogadores.reduce((s, l) => s + l.objetivos, 0),
    perfil,
    kdDoTime: kdDoTime(grupo),
    /** Médias entre os jogadores, para as setas do cartão grande. */
    medias: {
      kost: mediaDe(grupo.jogadores.map((l) => (grupo.roundsComKills ? l.kost : null))),
      srv: mediaDe(grupo.jogadores.map((l) => (grupo.roundsComKills ? l.srv : null))),
      duelos: duelosDoTime,
    },
    tempo,
    eixos,
    aberturas: { geral: aberturas.geral, time: aberturas.time, meu: minhas },
    relogioDoDuelo,
    relogio: { painel: relogio, meu: relogio.jogadores[p]! },
    ganhos: ganhos.jogadores[p]!,
    situacao: { painel: situacao, meu: situacao.jogadores[p]! },
    ultimo: { painel: ultimo, meu: ultimo.jogadores[p]! },
    operadores: painelOperadores(dados, comLado, nome),
    /** As kills e mortes dele, da mais nova para a mais antiga. */
    duelos: listaDeDuelos(dados, { ...comLado, jogador: nome }),
    /** K/D do time em cada mapa, para a marca da barra "por mapa". */
    mapas: perfil.mapas
      .filter((m) => m.kills + m.mortes > 0)
      .map((m) => {
        const bloco = painel.mapas.find((x) => x.mapa === m.mapa)!;
        return { ...m, kdDoTime: kdDoTime(bloco[chave]) };
      })
      .sort((a, b) => b.kd - a.kd || b.roundsComKills - a.roundsComKills),
  };
}

export type ContasDoJogador = ReturnType<typeof contasDoJogador>;
