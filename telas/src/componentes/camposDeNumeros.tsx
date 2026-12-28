import { type ReactNode, useMemo } from 'react';
import { conversaoDeOpkDoTime } from '../../../shared/painel/src/analises/index.ts';
import { conversaoDeOpk, type JogadorENumeros, type Lado, ratingDoTime } from '../../../shared/painel/src/index.ts';
import { numero, porCento } from '../nucleo/formatos';
import { useLingua } from '../nucleo/lingua';
import { conversao as C } from '../textos/conversao';
import { jogadores as T } from '../textos/jogadores';
import type { Lingua, Texto } from '../textos/tipos';
import { Kd } from './Kd';
import type { ContaExplicada } from './TituloExplicado';

export interface CampoDeNumero {
  id: string;
  titulo: Texto;
  /** O título onde a tabela é estreita (dentro de um bomb ou de uma strat). */
  curto: Texto;
  valor: (l: JogadorENumeros) => number;
  celula: (l: JogadorENumeros) => ReactNode;
  /** O do time; vazio nos que são de cada jogador. */
  time: ReactNode;
  /** O título explica a conta (`TituloExplicado`). */
  conta?: ContaExplicada;
}

/** O valor de quem tem "-", só para ordenar: da maior para a menor, depois de quem tem 0%. */
const SEM_CONTA = -1;

/** O objetivo tem o nome do que se faz naquele lado (pedido do analista): plant no ataque, defuse na defesa. Só com os dois lados juntos é "Objectives". */
export const nomeDoObjetivo = (lado: Lado | ''): Texto => (lado === 'atk' ? T.plants : lado === 'def' ? T.defuses : T.objetivos);

/** Os números de cada jogador num grupo de rounds. São os mesmos em toda tabela de jogadores: a de "All", a de um bomb e a de uma strat. */
export function camposDeNumeros(jogadores: readonly JogadorENumeros[], roundsComKills: number, lado: Lado | '', lingua: Lingua): CampoDeNumero[] {
  // sem nenhum round com kills preenchidas, 0,00 pareceria um número de verdade
  const k = (x: ReactNode): ReactNode => (roundsComKills === 0 ? '-' : x);
  const pct = (v: number) => porCento(v, 0, lingua);
  // sem nenhum primeiro duelo não há conta
  const duelos = (v: number | null) => (v === null ? '-' : pct(v));
  // só as mortes com resposta: sem o nome do adversário não há como saber, e 0% pareceria que nenhuma foi trocada
  const trocadas = (trocas: number, sabidas: number) => (sabidas === 0 ? '-' : pct(trocas / sabidas));
  const soma = (f: (l: JogadorENumeros) => number) => jogadores.reduce((s, l) => s + f(l), 0);
  const campo = (id: string, titulo: Texto, valor: CampoDeNumero['valor'], celula: CampoDeNumero['celula'], time: ReactNode = '', curto = titulo, conta?: ContaExplicada): CampoDeNumero => ({
    id,
    titulo,
    curto,
    valor,
    celula,
    time,
    ...(conta && { conta }),
  });
  return [
    // o do time é a média dos jogadores
    campo('rating', T.rating, (l) => l.rating, (l) => k(numero(l.rating, 2, lingua)), k(numero(ratingDoTime(jogadores), 2, lingua))),
    campo('kd', T.kd, (l) => l.kd, (l) => k(<Kd kills={l.kills} mortes={l.mortes} />), k(<Kd kills={soma((l) => l.kills)} mortes={soma((l) => l.mortes)} />)),
    campo('kpr', T.kpr, (l) => l.kpr, (l) => k(numero(l.kpr, 2, lingua))),
    campo('srv', T.srv, (l) => l.srv, (l) => k(pct(l.srv))),
    campo('kost', T.kost, (l) => l.kost, (l) => k(pct(l.kost)), '', T.kost, 'kost'),
    campo('trade', T.trade, (l) => (l.mortesSabidas ? l.trocas / l.mortesSabidas : SEM_CONTA), (l) => trocadas(l.trocas, l.mortesSabidas), trocadas(soma((l) => l.trocas), soma((l) => l.mortesSabidas)), T.trade, 'troca'),
    campo('opk', T.opk, (l) => l.opk, (l) => l.opk, soma((l) => l.opk)),
    campo('opd', T.opd, (l) => l.opd, (l) => l.opd, soma((l) => l.opd)),
    campo('conv', C.deOpk, (l) => conversaoDeOpk(l) ?? SEM_CONTA, (l) => duelos(conversaoDeOpk(l)), duelos(conversaoDeOpkDoTime(jogadores)), C.deOpkCurta, 'opk'),
    campo('convRound', C.deRound, (l) => (l.opk ? l.opkConversao : SEM_CONTA), (l) => (l.opk ? pct(l.opkConversao) : '-'), '', C.deRoundCurta, 'round'),
    campo('1vx', T.umContraXCurto, (l) => l.umContraX, (l) => l.umContraX, soma((l) => l.umContraX)),
    campo('obj', nomeDoObjetivo(lado), (l) => l.objetivos, (l) => l.objetivos, soma((l) => l.objetivos)),
  ];
}

export function useCamposDeNumeros(jogadores: readonly JogadorENumeros[], roundsComKills: number, lado: Lado | ''): CampoDeNumero[] {
  const { lingua } = useLingua();
  return useMemo(() => camposDeNumeros(jogadores, roundsComKills, lado, lingua), [jogadores, roundsComKills, lado, lingua]);
}
