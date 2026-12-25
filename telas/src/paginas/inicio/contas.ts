/**
 * O que a primeira tela mostra, tirado das contas dos painéis (os mesmos números da planilha). Nada aqui inventa
 * uma conta: cada número vem do motor; aqui só se escolhe, ordena e soma o que ele deu.
 */
import { MINIMO_DE_ROUNDS_DO_JOGADOR, MINIMO_DE_ROUNDS_DO_MAPA, roundsPorDuelo, serieDaHomepage } from '../../../../shared/painel/src/analises/index.ts';
import { noPeriodo, pesoDaLinha } from '../../../../shared/painel/src/filtros.ts';
import { lerDia, segundaDaSemana } from '../../../../shared/painel/src/valores.ts';
import { conversaoDeOpk, type Dados, type FiltroBase, type MapaJogado, painelHomepage, painelIndividualStats, type PainelHomepage } from '../../../../shared/painel/src/index.ts';
import { comecoDosUltimos } from '../../nucleo/filtros';
import { mapasDosNumeros } from '../../nucleo/pool';

export const NA_TIRA = 10;

export type Lado = 'geral' | 'atk' | 'def';

export interface Taxa {
  w: number;
  n: number;
  /** De 0 a 1; 0 quando n = 0. */
  valor: number;
}
const taxa = (w: number, n: number): Taxa => ({ w, n, valor: n ? w / n : 0 });
/** Os primeiros duelos ganhos (OPK Conversion). */
const duelosGanhos = (d: { opk: number; opd: number }): Taxa => ({ w: d.opk, n: d.opk + d.opd, valor: conversaoDeOpk(d) ?? 0 });

export interface PontoNoTempo {
  /** O dia, ou a segunda-feira da semana (dia do motor). */
  dia: number;
  atk: Taxa;
  def: Taxa;
  duelos: Taxa;
}

export interface MapaNaLista {
  mapa: string;
  vitorias: number;
  empates: number;
  derrotas: number;
  /** Todos os scrims do mapa, também os sem placar: é deles que o winrate é a parte. */
  scrims: number;
  /** Winrate de mapas (a coluna "Wins (%)" da planilha). */
  winrate: number;
  atk: Taxa;
  def: Taxa;
  /** Rounds jogados (ataque + defesa). */
  rounds: number;
}

export interface MapaNoRanking {
  mapa: MapaNaLista;
  /** O número grande do lado escolhido. */
  valor: number;
  /** Menos que o mínimo de rounds no lado escolhido: fica no fim, marcado. */
  poucos: boolean;
}

/** O winrate dos rounds depois de um primeiro duelo, no total e em cada lado. */
export type TaxaPorLado = Record<Lado, Taxa>;

/** O winrate com OPK (o primeiro duelo foi nosso) e com OPD (foi deles). */
export interface PorDuelo {
  opk: TaxaPorLado;
  opd: TaxaPorLado;
}

export interface JogadorNoInicio {
  nome: string;
  indice: number;
  kills: number;
  mortes: number;
  kd: number;
  duelos: Taxa;
}

export interface ContasDoInicio {
  painel: PainelHomepage;
  totais: { vitorias: number; empates: number; derrotas: number; total: number; winrate: number };
  atk: Taxa;
  def: Taxa;
  duelos: Taxa;
  /** O winrate de rounds com OPK e com OPD: no total e em cada mapa com algum desses rounds. */
  porDuelo: PorDuelo & { mapas: ({ mapa: string } & PorDuelo)[] };
  /** Os gráficos no tempo têm um ponto por dia (período de até 6 semanas) ou um por semana. */
  porDia: boolean;
  noTempo: PontoNoTempo[];
  /** O winrate de mapas no tempo (o "Winrate Over Time" da planilha, que é por semana). */
  winrateNoTempo: (Taxa & { dia: number })[];
  mapas: MapaNaLista[];
  /** Do mais antigo para o mais novo, no máximo 10. */
  tira: MapaJogado[];
  jogadores: JogadorNoInicio[];
  /** Média do time: todas as kills / todas as mortes. */
  kdDoTime: number;
  roundsComKills: number;
  /** Scrims do período que estão na busca de VODs mas não nos números daqui. */
  naoContados: NaoContados;
  /** O primeiro e o último dia dos scrims que estão nos números (null = nenhum com data). */
  periodo: { inicio: number; fim: number } | null;
}

export interface NaoContados {
  semTier: number;
  semPlacar: number;
  semMapa: number;
}

/**
 * Sem escolha de tier nem de adversário, a busca de VODs mostra até a linha ainda sem tier; os números (como na planilha)
 * não contam essa, nem o mapa sem placar, nem a linha sem o nome do mapa. Aqui sai quantas são, para a tela dizer.
 */
export function naoContados(dados: Dados, filtro: FiltroBase): NaoContados {
  const livre = !filtro.porAdversario && (!filtro.tiers || Boolean(filtro.tiers[1] && filtro.tiers[2] && filtro.tiers[3]));
  const peso = pesoDaLinha(filtro, true);
  const dentro = noPeriodo(filtro);
  const fora: NaoContados = { semTier: 0, semPlacar: 0, semMapa: 0 };
  for (const m of dados.mapas) {
    if (livre && m.tier === null && dentro(m.dia)) fora.semTier++;
    else if (peso(m) === 0) continue;
    else if (m.mapa === '') fora.semMapa++;
    else if (m.resultado === null) fora.semPlacar++;
  }
  return fora;
}

/** Do mais novo para o mais antigo; no mesmo dia, na ordem da planilha (que já põe o mais novo em cima). */
export function maisNovosPrimeiro<T extends { dia: number | null }>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (b.dia ?? -Infinity) - (a.dia ?? -Infinity));
}

/** Os mapas jogados que entram nos números da Homepage (mesma seleção de linhas), do mais novo para o mais antigo. */
export function jogosDoInicio(dados: Dados, filtro: FiltroBase, painel: PainelHomepage): MapaJogado[] {
  const peso = pesoDaLinha(filtro, true);
  const naLista = new Set(painel.mapas.map((m) => m.mapa.toLowerCase()));
  return maisNovosPrimeiro(dados.mapas.filter((m) => peso(m) > 0 && naLista.has(m.mapa.toLowerCase()) && m.resultado !== null));
}

/** Seis semanas: até este intervalo os gráficos no tempo são por dia; acima dele, por semana. */
export const DIAS_NO_GRAFICO_POR_DIA = 42;

/** Sem período escolhido é por semana. Com uma data só, o intervalo vai do primeiro scrim ou até hoje. */
export function graficoPorDia(dados: Dados, filtro: FiltroBase, hoje: Date = new Date()): boolean {
  const [de, ate] = [lerDia(filtro.inicio), lerDia(filtro.fim)];
  if (de === null && ate === null) return false;
  const comeco = de ?? periodoDos(dados.mapas)?.inicio ?? ate!;
  return (ate ?? lerDia(comecoDosUltimos(1, hoje))!) - comeco <= DIAS_NO_GRAFICO_POR_DIA;
}

/** Mapas ganhos sobre mapas jogados em cada semana (ou dia) com scrim. Mapa sem data fica de fora. */
export function winrateNoTempo(jogos: readonly { dia: number | null; resultado: MapaJogado['resultado'] }[], porDia: boolean): (Taxa & { dia: number })[] {
  const pontos = new Map<number, { w: number; n: number }>();
  for (const j of jogos) {
    if (j.dia === null) continue;
    const quando = porDia ? j.dia : segundaDaSemana(j.dia);
    const s = pontos.get(quando) ?? { w: 0, n: 0 };
    s.n += 1;
    if (j.resultado === 'W') s.w += 1;
    pontos.set(quando, s);
  }
  return [...pontos].sort(([a], [b]) => a - b).map(([dia, s]) => ({ dia, ...taxa(s.w, s.n) }));
}

/** O primeiro e o último dia de uma lista de mapas jogados. */
export function periodoDos(jogos: readonly { dia: number | null }[]): { inicio: number; fim: number } | null {
  const dias = jogos.flatMap((j) => (j.dia === null ? [] : [j.dia]));
  return dias.length ? { inicio: Math.min(...dias), fim: Math.max(...dias) } : null;
}

/** Os mapas são os do filtro; sem eles, os da Homepage. */
export function porDuelo(dados: Dados, filtro: Parameters<typeof roundsPorDuelo>[1]): ContasDoInicio['porDuelo'] {
  const linhas = roundsPorDuelo(dados, filtro);
  const taxas = (quais: typeof linhas, duelo: 'opk' | 'opd'): TaxaPorLado => {
    const doLado = (lado: 'atk' | 'def'): Taxa => {
      const soma = (f: 'w' | 'l') => quais.reduce((s, m) => s + m[duelo][lado][f], 0);
      return taxa(soma('w'), soma('w') + soma('l'));
    };
    const [atk, def] = [doLado('atk'), doLado('def')];
    return { atk, def, geral: taxa(atk.w + def.w, atk.n + def.n) };
  };
  const de = (quais: typeof linhas): PorDuelo => ({ opk: taxas(quais, 'opk'), opd: taxas(quais, 'opd') });
  return { ...de(linhas), mapas: linhas.map((m) => ({ mapa: m.mapa, ...de([m]) })) };
}

export function contasDoInicio(dados: Dados, filtro: FiltroBase, hoje: Date = new Date()): ContasDoInicio {
  const comMapas = { ...filtro, mapas: mapasDosNumeros(dados) };
  const painel = painelHomepage(dados, comMapas);
  const mapas: MapaNaLista[] = painel.mapas
    .filter((m) => m.scrims > 0)
    .map((m) => ({
      mapa: m.mapa,
      vitorias: m.wins,
      empates: m.draws,
      derrotas: m.losses,
      scrims: m.scrims,
      winrate: m.winPct,
      atk: taxa(m.atk.w, m.atk.w + m.atk.l),
      def: taxa(m.def.w, m.def.w + m.def.l),
      rounds: m.rounds,
    }));
  const soma = (f: (m: PainelHomepage['mapas'][number]) => number) => painel.mapas.reduce((s, m) => s + f(m), 0);
  const opk = soma((m) => m.duelos.geral.opk);
  const opd = soma((m) => m.duelos.geral.opd);
  const porDia = graficoPorDia(dados, filtro, hoje);
  const noTempo = serieDaHomepage(dados, comMapas, { porDia })
    .filter((p) => p.dia !== null)
    .map((p) => ({ dia: p.dia!, atk: taxa(p.atk.w, p.atk.w + p.atk.l), def: taxa(p.def.w, p.def.w + p.def.l), duelos: duelosGanhos(p) }));
  const jogos = jogosDoInicio(dados, filtro, painel);

  const ind = painelIndividualStats(dados, filtro).total.geral;
  const jogadores = ind.jogadores
    .map((j, indice) => ({ nome: j.jogador, indice, kills: j.kills, mortes: j.mortes, kd: j.kd, duelos: duelosGanhos(j) }))
    .filter((j) => j.kills + j.mortes > 0)
    .sort((a, b) => b.kd - a.kd || b.kills - a.kills);
  const todasAsKills = ind.jogadores.reduce((s, j) => s + j.kills, 0);
  const todasAsMortes = ind.jogadores.reduce((s, j) => s + j.mortes, 0);
  const t = painel.totais;
  return {
    painel,
    totais: { vitorias: t.wins, empates: t.draws, derrotas: t.losses, total: t.total, winrate: t.total ? t.wins / t.total : 0 },
    atk: taxa(soma((m) => m.atk.w), soma((m) => m.atk.w + m.atk.l)),
    def: taxa(soma((m) => m.def.w), soma((m) => m.def.w + m.def.l)),
    duelos: duelosGanhos({ opk, opd }),
    porDuelo: porDuelo(dados, comMapas),
    porDia,
    noTempo,
    winrateNoTempo: winrateNoTempo(jogos, porDia),
    mapas,
    tira: jogos.slice(0, NA_TIRA).reverse(),
    jogadores,
    kdDoTime: todasAsMortes ? todasAsKills / todasAsMortes : todasAsKills,
    roundsComKills: ind.roundsComKills,
    naoContados: naoContados(dados, filtro),
    periodo: periodoDos(jogos),
  };
}

/** O ranking do lado escolhido. Quem tem menos que o mínimo de rounds vai para o fim, marcado. */
export function ranking(mapas: readonly MapaNaLista[], lado: Lado, minimo = MINIMO_DE_ROUNDS_DO_MAPA): MapaNoRanking[] {
  return mapas
    .map((m) => {
      const rounds = lado === 'geral' ? m.rounds : m[lado].n;
      return { mapa: m, valor: lado === 'geral' ? m.winrate : m[lado].valor, poucos: rounds < minimo, rounds };
    })
    .filter((x) => x.rounds > 0)
    .sort(
      (a, b) =>
        Number(a.poucos) - Number(b.poucos) ||
        b.valor - a.valor ||
        a.mapa.derrotas - b.mapa.derrotas ||
        b.rounds - a.rounds ||
        a.mapa.mapa.localeCompare(b.mapa.mapa),
    )
    .map(({ mapa, valor, poucos }) => ({ mapa, valor, poucos }));
}

/** O K/D só entra no ranking de jogadores com este mínimo de rounds com kills (o mesmo do "melhor mapa"). */
export const temAmostraDeJogadores = (roundsComKills: number): boolean => roundsComKills >= MINIMO_DE_ROUNDS_DO_JOGADOR;
export { MINIMO_DE_ROUNDS_DO_JOGADOR, MINIMO_DE_ROUNDS_DO_MAPA };
