/**
 * O que a tela de um mapa mostra. Cada número vem de um painel da planilha (Homepage, Bomb Stats, Strats Stats,
 * Individual Stats) ou das análises do motor; aqui só se escolhe e ordena.
 */
import {
  bansDoMapa,
  derrotasRecentes,
  kdDoTime,
  MINIMO_DE_ROUNDS_DO_JOGADOR,
  painelOperadores,
  roundsDosBombs,
  serieDoMapa,
} from '../../../../shared/painel/src/analises/index.ts';
import { pesoDaLinha } from '../../../../shared/painel/src/filtros.ts';
import {
  type Dados,
  type FiltroBase,
  type Lado,
  type LinhaDeBomb,
  type LinhaDeStrat,
  type MapaJogado,
  painelBombStats,
  painelHomepage,
  painelIndividualStats,
  painelStratsStats,
} from '../../../../shared/painel/src/index.ts';

/** Para concorrer a melhor ou pior bomb, o bomb (num lado) tem que ter pelo menos estes rounds. */
export const MINIMO_DE_ROUNDS_DO_BOMB = 6;
export const NA_TIRA = 5;

/** Todos os mapas que aparecem nos dados, em ordem alfabética (o seletor não muda com os filtros). */
export function listaDeMapas(dados: Dados): string[] {
  const nomes = new Map<string, string>();
  for (const m of dados.mapas) if (m.mapa) nomes.set(m.mapa.toLowerCase(), m.mapa);
  for (const r of dados.rounds) if (r.mapa && r.situacao === 'normal' && !nomes.has(r.mapa.toLowerCase())) nomes.set(r.mapa.toLowerCase(), r.mapa);
  return [...nomes.values()].sort((a, b) => a.localeCompare(b));
}

/** O mapa pedido no endereço, se existir; senão, o mais jogado no filtro (empate: ordem alfabética). */
export function mapaEscolhido(dados: Dados, filtro: FiltroBase, pedido: string): string {
  const lista = listaDeMapas(dados);
  const achado = lista.find((m) => m.toLowerCase() === pedido.trim().toLowerCase());
  if (achado) return achado;
  const peso = pesoDaLinha(filtro, true);
  const vezes = new Map<string, number>();
  for (const m of dados.mapas) if (peso(m) > 0) vezes.set(m.mapa.toLowerCase(), (vezes.get(m.mapa.toLowerCase()) ?? 0) + 1);
  return [...lista].sort((a, b) => (vezes.get(b.toLowerCase()) ?? 0) - (vezes.get(a.toLowerCase()) ?? 0) || a.localeCompare(b))[0] ?? '';
}

export interface BombDoLado {
  lado: Lado;
  linha: LinhaDeBomb;
  /** W, L ou sem marca, do mais antigo para o mais novo. */
  resultados: ('W' | 'L' | 'T' | null)[];
}

export interface StratDoLado {
  lado: Lado;
  linha: LinhaDeStrat;
}

export interface JogadorNoMapa {
  nome: string;
  indice: number;
  kills: number;
  mortes: number;
  kd: number;
}

export function contasDoMapa(dados: Dados, filtro: FiltroBase, mapa: string) {
  const chave = mapa.toLowerCase();
  const linha = painelHomepage(dados, { ...filtro, mapas: [mapa] }).mapas[0]!;
  const serie = serieDoMapa(dados, mapa, filtro);
  const peso = pesoDaLinha(filtro, true);
  // a aba Homepage vem do mais novo para o mais antigo; a data ordena o que estiver fora de ordem
  const jogos: MapaJogado[] = dados.mapas.filter((m) => m.mapa.toLowerCase() === chave && peso(m) > 0).sort((a, b) => (b.dia ?? 0) - (a.dia ?? 0));

  const doBombStats = painelBombStats(dados, filtro).mapas.find((m) => m.mapa.toLowerCase() === chave) ?? null;
  const resultados = roundsDosBombs(dados, mapa, filtro);
  const doLado = (lado: Lado, l: LinhaDeBomb): BombDoLado => ({
    lado,
    linha: l,
    resultados: resultados.find((x) => x.lado === lado && x.bomb.toLowerCase() === l.bomb.toLowerCase())?.resultados ?? [],
  });
  // um item por bomb, com os dois lados juntos, na ordem da planilha
  const bombs = (doBombStats?.def ?? []).map((d, i) => ({ bomb: d.bomb, nome: d.nome, atk: doLado('atk', doBombStats!.atk[i]!), def: doLado('def', d) }));
  // o melhor e o pior de cada lado: misturados, a defesa quase sempre é o melhor e o ataque o pior
  const destaquesDo = (lado: Lado): { melhor: BombDoLado | null; pior: BombDoLado | null } => {
    const candidatos = bombs.map((b) => b[lado]).filter((x) => x.linha.rounds >= MINIMO_DE_ROUNDS_DO_BOMB);
    const ordenados = candidatos.sort((a, b) => b.linha.winPct - a.linha.winPct || b.linha.rounds - a.linha.rounds);
    // com um só candidato não há "pior"
    return { melhor: ordenados[0] ?? null, pior: ordenados.length > 1 ? ordenados.at(-1)! : null };
  };

  const individual = painelIndividualStats(dados, filtro).mapas.find((m) => m.mapa?.toLowerCase() === chave)?.geral ?? null;
  const roundsComKills = individual?.roundsComKills ?? 0;
  const jogadores: JogadorNoMapa[] =
    individual && roundsComKills >= MINIMO_DE_ROUNDS_DO_JOGADOR
      ? individual.jogadores
          .map((j, indice) => ({ nome: j.jogador, indice, kills: j.kills, mortes: j.mortes, kd: j.kd }))
          .sort((a, b) => b.kd - a.kd || b.kills - a.kills)
      : [];

  const painelStrats = painelStratsStats(dados, { ...filtro, mapa });
  const strats: StratDoLado[] = (['atk', 'def'] as const)
    .flatMap((lado) => painelStrats[lado].map((l) => ({ lado, linha: l })))
    .sort((a, b) => b.linha.vezes - a.linha.vezes || b.linha.winPct - a.linha.winPct || a.linha.strat.localeCompare(b.linha.strat));

  return {
    mapa,
    linha,
    serie,
    jogos,
    tira: jogos.filter((j) => j.resultado !== null).slice(0, NA_TIRA).reverse(),
    bombs,
    destaques: { atk: destaquesDo('atk'), def: destaquesDo('def') },
    semBomb: (doBombStats?.semBomb.atk ?? 0) + (doBombStats?.semBomb.def ?? 0),
    jogadores,
    roundsComKills,
    kdDoTime: individual ? kdDoTime(individual) : null,
    strats,
    semStrat: painelStrats.semStrat.atk + painelStrats.semStrat.def,
    bans: bansDoMapa(jogos),
    perdidos: derrotasRecentes(dados, mapa, filtro, 7),
    operadores: painelOperadores(dados, { ...filtro, mapa }),
  };
}

export type ContasDoMapa = ReturnType<typeof contasDoMapa>;
