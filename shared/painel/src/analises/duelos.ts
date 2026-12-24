/** A lista de duelos (cada kill e cada morte nossa, com o contexto) e os pontos do mapa de duelos. */
import type { Dados, Dia, Lado, Resultado } from '../tipos.ts';
import { linhaDoTempo, type LanceDoRound, type LinhaDoTempo } from './linhaDoTempo.ts';
import { eventosPorRound, posicaoDoJogador, roundsDaAnalise } from './selecao.ts';
import type { FiltroDeAnalise, Situacao3 } from './tipos.ts';
import { trocasDoRound } from './trocas.ts';

export interface FiltroDeDuelos extends FiltroDeAnalise {
  /** Nome como em `dados.jogadores`; "" ou "All" = todos. */
  jogador?: string;
  tipo?: 'kill' | 'morte' | '';
  /** A sigla do operador do nosso jogador. */
  operador?: string;
  resultado?: Resultado | '';
  situacao?: Situacao3 | '';
}

export interface Duelo {
  /** Posição em `dados.rounds` e em `dados.eventos`. */
  round: number;
  evento: number;
  dia: Dia | null;
  adversario: string;
  mapa: string;
  numero: number | null;
  lado: Lado | null;
  bomb: string;
  resultado: Resultado | null;
  jogador: number | null;
  quem: string;
  /** Sigla do operador dele neste round; null = a planilha não tem. */
  operador: string | null;
  tipo: 'kill' | 'morte';
  /** Nome do outro lado do duelo (coluna "Opponent"); null = não tem. */
  oponente: string | null;
  relogio: number | null;
  posPlant: number | null;
  nos: number | null;
  eles: number | null;
  situacao: Situacao3 | null;
  /** O primeiro duelo do round, pelas colunas OPK OR OPD e Player. */
  abertura: 'OPK' | 'OPD' | null;
  /** Na morte: um companheiro matou logo depois. null = não dá para saber. */
  trocada: boolean | null;
  /** Na kill: ela trocou a morte de um companheiro. */
  troca: boolean;
  /** O vídeo no momento; sem link na Kill Timings, o do começo do round. */
  url: string;
}

/** Sigla do operador do jogador no round; vazio e "?" = não tem. */
export function operadorNoRound(dados: Dados, round: number, jogador: number | null): string | null {
  if (jogador === null) return null;
  const t = dados.rounds[round]?.operadores[jogador]?.toLowerCase() ?? '';
  return t === '' || t === '?' ? null : t;
}

/** O lance que é o primeiro duelo do round: o primeiro do jogador marcado, do tipo marcado. */
export function lanceDaAbertura(dados: Dados, linha: LinhaDoTempo): LanceDoRound | null {
  const r = dados.rounds[linha.round]!;
  if (r.duelo === null || r.duelista === null) return null;
  const tipo = r.duelo === 'OPK' ? 'kill' : 'morte';
  return linha.lances.find((l) => l.tipo === tipo && l.jogador === r.duelista) ?? null;
}

/** Os duelos dos rounds do filtro: os rounds mais novos primeiro e, dentro do round, em ordem de tempo. */
export function listaDeDuelos(dados: Dados, filtro: FiltroDeDuelos = {}, porRound = eventosPorRound(dados)): Duelo[] {
  const jogador = posicaoDoJogador(dados, filtro.jogador);
  const operador = filtro.operador && filtro.operador.toLowerCase() !== 'all' ? filtro.operador.toLowerCase() : null;
  const lista: Duelo[] = [];
  const rounds = roundsDaAnalise(dados, filtro);
  for (let n = rounds.length - 1; n >= 0; n--) {
    const i = rounds[n]!;
    const r = dados.rounds[i]!;
    if (filtro.resultado && r.resultado !== filtro.resultado) continue;
    const linha = linhaDoTempo(dados, i, porRound[i] ?? []);
    const abertura = lanceDaAbertura(dados, linha);
    const trocas = trocasDoRound(linha);
    for (const l of linha.lances) {
      if (l.tipo === 'plant') continue;
      if (filtro.tipo && l.tipo !== filtro.tipo) continue;
      if (jogador !== null && l.jogador !== jogador) continue;
      if (filtro.situacao && l.situacao !== filtro.situacao) continue;
      const op = operadorNoRound(dados, i, l.jogador);
      if (operador !== null && op !== operador) continue;
      lista.push({
        round: i,
        evento: l.evento,
        dia: r.dia,
        adversario: r.adversario,
        mapa: r.mapa,
        numero: r.numero,
        lado: r.lado,
        bomb: r.bomb,
        resultado: r.resultado,
        jogador: l.jogador,
        quem: l.quem,
        operador: op,
        tipo: l.tipo,
        oponente: l.oponente,
        relogio: l.relogio,
        posPlant: l.posPlant,
        nos: l.nos,
        eles: l.eles,
        situacao: l.situacao,
        abertura: l === abertura ? r.duelo : null,
        trocada: l.tipo === 'morte' ? (trocas.mortes.get(l.evento) ?? null) : null,
        troca: trocas.kills.has(l.evento),
        url: l.url || r.url,
      });
    }
  }
  return lista;
}

/** Segundos de ação de um round, do relógio em 3:00 até 0:00. */
export const DURACAO_DA_ACAO = 180;

/**
 * Onde o duelo entra no mapa de duelos. `x`: segundos desde o começo da ação (0 a 180); depois do plant, numa
 * faixa à parte, 180 + segundos desde o plant. `y`: vivos nossos menos vivos deles antes do duelo (-4 a 4).
 * null = sem hora ou sem situação: não entra no desenho, mas continua na lista.
 */
export function pontoNoMapa(d: Duelo): { x: number; y: number; depoisDoPlant: boolean } | null {
  if (d.nos === null || d.eles === null) return null;
  if (d.posPlant !== null) return { x: DURACAO_DA_ACAO + d.posPlant, y: d.nos - d.eles, depoisDoPlant: true };
  return d.relogio === null ? null : { x: DURACAO_DA_ACAO - d.relogio, y: d.nos - d.eles, depoisDoPlant: false };
}
