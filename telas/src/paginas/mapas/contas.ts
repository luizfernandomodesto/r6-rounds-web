/**
 * O que a tela de Maps mostra, com um mapa ou com vários: os mesmos quadrados, com as contas dos mapas que a tela recebeu. Cada número
 * vem de um painel da planilha (Homepage, Bomb Stats) ou das análises do motor; aqui só se escolhe e ordena.
 */
import { bansDoMapa, derrotasRecentes, MINIMO_DE_ROUNDS_DO_MAPA, painelOperadores, roundsDosBombs } from '../../../../shared/painel/src/analises/index.ts';
import { pesoDaLinha } from '../../../../shared/painel/src/filtros.ts';
import { type Dados, type FiltroBase, type Lado, type LinhaDeBomb, painelBombStats, type Round } from '../../../../shared/painel/src/index.ts';
import { type Ordem, ordenarLinhas } from '../../componentes/ordem';
import { contasDoInicio, type MapaNaLista, maisNovosPrimeiro, periodoDos } from '../inicio/contas';

/** Para concorrer a melhor ou pior bomb, o bomb (num lado) tem que ter pelo menos estes rounds com W ou L. */
export const MINIMO_DE_ROUNDS_DO_BOMB = 6;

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

/** As setas da lista de mapas por winrate: a do OPK vem ao lado da do winrate, no ataque, na defesa e no total; no fim, o winrate com OPK e com OPD. */
export const SETAS_DOS_MAPAS = ['mapa', 'scrims', 'atk', 'atkOpk', 'def', 'defOpk', 'winrate', 'opk', 'comOpk', 'comOpd'] as const;
export type SetaDosMapas = (typeof SETAS_DOS_MAPAS)[number];

/** Como a lista de mapas começa. */
export const MAIOR_WINRATE = { id: 'winrate', sentido: 'descending' } as const;

/** O OPK que fica ao lado de cada winrate. */
export const OPK_AO_LADO = { atk: 'atkOpk', def: 'defOpk', winrate: 'opk' } as const satisfies Partial<Record<SetaDosMapas, SetaDosMapas>>;
export type SetaDeWinrate = keyof typeof OPK_AO_LADO;
export type SetaDeOpk = (typeof OPK_AO_LADO)[SetaDeWinrate];
/** O winrate de rounds com OPK e com OPD. */
export type SetaDeDuelo = 'comOpk' | 'comOpd';

/** Cada coluna de porcentagem: a taxa (sem nada em `n`, a linha tem um traço) e de quantos rounds, ou primeiros duelos, ela saiu. */
const TAXAS: Record<SetaDeWinrate | SetaDeOpk | SetaDeDuelo, (m: MapaNaLista) => { valor: number; n: number; de: number }> = {
  atk: ({ atk }) => ({ ...atk, de: atk.n }),
  def: ({ def }) => ({ ...def, de: def.n }),
  winrate: (m) => ({ valor: m.winrate, n: m.scrims, de: m.rounds }),
  atkOpk: ({ duelos: { atk } }) => ({ ...atk, de: atk.n }),
  defOpk: ({ duelos: { def } }) => ({ ...def, de: def.n }),
  opk: ({ duelos: { geral } }) => ({ ...geral, de: geral.n }),
  comOpk: ({ porDuelo: { opk } }) => ({ ...opk.geral, de: opk.geral.n }),
  comOpd: ({ porDuelo: { opd } }) => ({ ...opd.geral, de: opd.geral.n }),
};
const temTaxa = (id: string): id is keyof typeof TAXAS => Object.hasOwn(TAXAS, id);

/** Com menos rounds (ou duelos) que o mínimo, o número da coluna ainda não diz se o mapa vai bem ou mal. */
export function poucosRounds(m: MapaNaLista, id: string): boolean {
  if (!temTaxa(id)) return false;
  const { n, de } = TAXAS[id](m);
  return n > 0 && de < MINIMO_DE_ROUNDS_DO_MAPA;
}

/**
 * Os mapas pelo nome, pelos scrims (os que têm placar, os da linha), pelo winrate (de scrims, ou de rounds num lado, com OPK ou com OPD) ou pelo OPK. Nas
 * porcentagens, o que tem poucos rounds vai para o fim nos dois sentidos, e o que tem um traço, para depois dele. No empate, o que perdeu
 * menos vem antes, e depois o mais jogado.
 */
export function ordenarMapas(mapas: readonly MapaNaLista[], { id, sentido }: Ordem): MapaNaLista[] {
  if (id === 'mapa') return ordenarLinhas(mapas, (m) => m.mapa, sentido);
  const base = [...mapas].sort((a, b) => a.derrotas - b.derrotas || b.rounds - a.rounds || a.mapa.localeCompare(b.mapa));
  if (!temTaxa(id)) return ordenarLinhas(base, (m) => m.vitorias + m.empates + m.derrotas, sentido);
  const taxa = TAXAS[id];
  const doGrupo = (passa: (m: MapaNaLista) => boolean) => ordenarLinhas(base.filter((m) => taxa(m).n > 0 && passa(m)), (m) => taxa(m).valor, sentido);
  return [...doGrupo((m) => !poucosRounds(m, id)), ...doGrupo((m) => poucosRounds(m, id)), ...base.filter((m) => taxa(m).n === 0)];
}

export interface BombDoLado {
  lado: Lado;
  mapa: string;
  linha: LinhaDeBomb;
  /** Do mais antigo para o mais novo. */
  rounds: Round[];
}

/** Um bomb de um mapa, com os dois lados juntos. */
export interface BombNosDoisLados {
  bomb: string;
  nome: string;
  mapa: string;
  atk: BombDoLado;
  def: BombDoLado;
}

/** Rounds do bomb num lado que já têm W ou L na planilha: a % do bomb é sobre eles (pedido do analista). */
export const decididos = (linha: LinhaDeBomb): number => linha.w + linha.l;

/** Rounds do bomb nas contas, no ataque e na defesa. */
export const roundsDoBomb = (b: BombNosDoisLados): number => b.atk.linha.rounds + b.def.linha.rounds;

const foraDasContas = (b: BombDoLado): number => b.linha.naoContados ?? 0;

/**
 * Os bombs da lista de um lado. O que a planilha deixa zerado só faz sentido com o aviso ao lado, que é do administrador; de vários mapas,
 * o que não tem nenhum round neste lado só faria volume.
 */
export function bombsDaLista(bombs: readonly BombNosDoisLados[], lado: Lado, um: boolean, veAvisos: boolean): BombDoLado[] {
  return bombs.map((b) => b[lado]).filter((b) => b.linha.rounds > 0 || (foraDasContas(b) > 0 ? veAvisos : um));
}

/** As setas de cada lista de bombs (pedido do analista). Com um mapa só, a do mapa não teria o que ordenar. */
export const SETAS_DOS_BOMBS = { um: ['bomb', 'rounds', 'winrate'], varios: ['mapa', 'bomb', 'rounds', 'winrate'] } as const;
export type SetaDosBombs = (typeof SETAS_DOS_BOMBS)['varios'][number];

/** Como cada lista começa. */
export const MAIS_JOGADOS = { id: 'rounds', sentido: 'descending' } as const;

/**
 * Os bombs de um lado pelo mapa, pelo nome, pelos rounds ou pelo winrate. No empate, o que tem mais rounds vem antes nos dois sentidos. No
 * winrate, o que não tem nenhum round com W ou L vai para o fim nos dois sentidos, porque não é nem o melhor nem o pior.
 */
export function ordenarBombs(bombs: readonly BombDoLado[], { id, sentido }: Ordem): BombDoLado[] {
  const base = [...bombs].sort((a, b) => b.linha.rounds - a.linha.rounds);
  if (id === 'rounds') return ordenarLinhas(base, (b) => b.linha.rounds, sentido);
  if (id !== 'winrate') return ordenarLinhas(base, (b) => (id === 'mapa' ? b.mapa : b.linha.nome), sentido);
  const com = base.filter((b) => decididos(b.linha) > 0).sort((a, b) => decididos(b.linha) - decididos(a.linha));
  return [...ordenarLinhas(com, (b) => b.linha.winPctDecididos, sentido), ...base.filter((b) => decididos(b.linha) === 0)];
}

/**
 * O melhor e o pior bomb de um lado. Entre os bombs de vários mapas, primeiro só os que têm rounds de sobra (o mínimo de um mapa): com
 * centenas de scrims, um bomb jogado 7 vezes não é o melhor de todos. Se a porcentagem na tela é a mesma, não há "pior".
 */
function destaquesDo(bombs: readonly BombNosDoisLados[], lado: Lado, um: boolean): { melhor: BombDoLado | null; pior: BombDoLado | null } {
  const com = (minimo: number) => bombs.map((b) => b[lado]).filter((x) => decididos(x.linha) >= minimo);
  const deSobra = um ? [] : com(MINIMO_DE_ROUNDS_DO_MAPA);
  const ordenados = (deSobra.length > 1 ? deSobra : com(MINIMO_DE_ROUNDS_DO_BOMB)).sort(
    (a, b) => b.linha.winPctDecididos - a.linha.winPctDecididos || decididos(b.linha) - decididos(a.linha),
  );
  const [melhor = null, ultimo = null] = [ordenados[0], ordenados.at(-1)];
  const naTela = (x: BombDoLado) => Math.round(100 * x.linha.winPctDecididos);
  return { melhor, pior: melhor && ultimo && naTela(ultimo) < naTela(melhor) ? ultimo : null };
}

/** `dados` já vêm só com os mapas da tela: um, os marcados, o pool ou todos. `um`: é a tela de um mapa. */
export function contasDosMapas(dados: Dados, filtro: FiltroBase, um: boolean, hoje: Date = new Date()) {
  const inicio = contasDoInicio(dados, filtro, hoje);
  const { mapas, totais } = inicio;
  // na tela de um mapa, os números são os da linha dele na Homepage, em que o winrate conta também o scrim sem placar
  const doMapa = um ? (mapas[0] ?? null) : null;

  const daBombStats = new Map(painelBombStats(dados, filtro).mapas.map((m) => [m.mapa.toLowerCase(), m]));
  const nomes = listaDeMapas(dados);
  const bombs = nomes.flatMap((mapa): BombNosDoisLados[] => {
    const painel = daBombStats.get(mapa.toLowerCase());
    if (!painel) return [];
    const rounds = new Map(roundsDosBombs(dados, mapa, filtro).map((x) => [`${x.lado}|${x.bomb}`.toLowerCase(), x.rounds]));
    const doLado = (lado: Lado, linha: LinhaDeBomb): BombDoLado => ({ lado, mapa, linha, rounds: rounds.get(`${lado}|${linha.bomb}`.toLowerCase()) ?? [] });
    return painel.def.map((d, i) => ({ bomb: d.bomb, nome: d.nome, mapa, atk: doLado('atk', painel.atk[i]!), def: doLado('def', d) }));
  });
  const semBomb = nomes.reduce((s, mapa) => {
    const x = daBombStats.get(mapa.toLowerCase())?.semBomb;
    return s + (x ? x.atk + x.def : 0);
  }, 0);

  const peso = pesoDaLinha(filtro, true);
  const jogos = maisNovosPrimeiro(dados.mapas.filter((m) => m.mapa !== '' && peso(m) > 0));
  return {
    ...inicio,
    // o mesmo recorte do `resumo`: na tela de um mapa, o scrim sem placar também conta
    periodo: doMapa ? periodoDos(jogos) : inicio.periodo,
    /** O winrate de mapas, as vitórias, os empates e as derrotas, e quantos scrims. */
    resumo: {
      vitorias: totais.vitorias,
      empates: totais.empates,
      derrotas: totais.derrotas,
      scrims: doMapa?.scrims ?? totais.total,
      winrate: doMapa?.winrate ?? totais.winrate,
    },
    bombs,
    // o melhor e o pior de cada lado: misturados, a defesa quase sempre é o melhor e o ataque o pior
    destaques: { atk: destaquesDo(bombs, 'atk', um), def: destaquesDo(bombs, 'def', um) },
    semBomb,
    bans: bansDoMapa(jogos),
    perdidos: derrotasRecentes(dados, null, filtro, 7).map((i) => dados.rounds[i]!),
    operadores: painelOperadores(dados, filtro),
  };
}

export type ContasDosMapas = ReturnType<typeof contasDosMapas>;
