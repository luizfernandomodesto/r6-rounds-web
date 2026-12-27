/**
 * O que a primeira tela mostra, tirado das contas dos painéis (os mesmos números da planilha). Nada aqui inventa
 * uma conta: cada número vem do motor; aqui só se escolhe, ordena e soma o que ele deu.
 */
import { MINIMO_DE_ROUNDS_DO_MAPA, roundsPorDuelo, type RoundsPorDuelo, serieDaHomepage } from '../../../../shared/painel/src/analises/index.ts';
import { noPeriodo, pesoDaLinha } from '../../../../shared/painel/src/filtros.ts';
import { lerDia, segundaDaSemana } from '../../../../shared/painel/src/valores.ts';
import { conversaoDeOpk, type Dados, type FiltroBase, type LinhaDaHomepage, type MapaJogado, painelHomepage, type PainelHomepage } from '../../../../shared/painel/src/index.ts';
import { comecoDosUltimos, type FiltrosComuns, SEM_FILTRO } from '../../nucleo/filtros';
import { mapasDosNumeros } from '../../nucleo/pool';

/** A Home mostra sempre os últimos 30 dias, sem filtro nenhum (pedido do analista). */
export const FILTRO_DA_HOME: FiltrosComuns = { ...SEM_FILTRO, periodo: '30' };

export const NA_TIRA = 5;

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
  /** Os primeiros duelos: o OPK (`w`) sobre OPK + OPD. Zerado no mapa sem scrim, mesmo com rounds já na planilha: a linha toda tem traços. */
  duelos: TaxaPorLado;
  /** O winrate de rounds com OPK e com OPD. Zerado como os primeiros duelos. */
  porDuelo: PorDuelo;
  /** Rounds jogados (ataque + defesa). */
  rounds: number;
}

/** Uma conta no total e em cada lado. */
export type TaxaPorLado = Record<Lado, Taxa>;

/** O winrate com OPK (o primeiro duelo foi nosso) e com OPD (foi deles). */
export interface PorDuelo {
  opk: TaxaPorLado;
  opd: TaxaPorLado;
}

export interface ContasDoInicio {
  painel: PainelHomepage;
  totais: { vitorias: number; empates: number; derrotas: number; total: number; winrate: number };
  atk: Taxa;
  def: Taxa;
  duelos: Taxa;
  /** O winrate de rounds com OPK e com OPD, em todos os mapas juntos. */
  porDuelo: PorDuelo;
  /** Os gráficos no tempo têm um ponto por dia (período de até 6 semanas) ou um por semana. */
  porDia: boolean;
  noTempo: PontoNoTempo[];
  /** O winrate de mapas no tempo (o "Winrate Over Time" da planilha, que é por semana). */
  winrateNoTempo: (Taxa & { dia: number })[];
  mapas: MapaNaLista[];
  /** Do mais antigo para o mais novo, no máximo 5. */
  tira: MapaJogado[];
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

/** O winrate com OPK e com OPD destes mapas juntos; sem nenhum mapa, tudo zerado. */
function porDuelo(mapas: readonly RoundsPorDuelo[]): PorDuelo {
  const taxas = (duelo: 'opk' | 'opd'): TaxaPorLado => {
    const doLado = (lado: 'atk' | 'def'): Taxa => {
      const soma = (f: 'w' | 'l') => mapas.reduce((s, m) => s + m[duelo][lado][f], 0);
      return taxa(soma('w'), soma('w') + soma('l'));
    };
    const [atk, def] = [doLado('atk'), doLado('def')];
    return { atk, def, geral: taxa(atk.w + def.w, atk.n + def.n) };
  };
  return { opk: taxas('opk'), opd: taxas('opd') };
}

const SEM_DUELOS: TaxaPorLado = { geral: taxa(0, 0), atk: taxa(0, 0), def: taxa(0, 0) };

/** `rounds`: os do primeiro duelo de cada mapa. */
const naLista = (rounds: ReturnType<typeof roundsPorDuelo>) => (m: LinhaDaHomepage): MapaNaLista => ({
  mapa: m.mapa,
  vitorias: m.wins,
  empates: m.draws,
  derrotas: m.losses,
  scrims: m.scrims,
  winrate: m.winPct,
  atk: taxa(m.atk.w, m.atk.w + m.atk.l),
  def: taxa(m.def.w, m.def.w + m.def.l),
  duelos: m.scrims > 0 ? { geral: duelosGanhos(m.duelos.geral), atk: duelosGanhos(m.duelos.atk), def: duelosGanhos(m.duelos.def) } : SEM_DUELOS,
  porDuelo: porDuelo(m.scrims > 0 ? rounds.filter((x) => x.mapa.toLowerCase() === m.mapa.toLowerCase()) : []),
  rounds: m.rounds,
});

/** Todos os mapas dos números, também os que não têm nenhum scrim no filtro. */
export function todosNaLista(dados: Dados, filtro: FiltroBase): MapaNaLista[] {
  const comMapas = { ...filtro, mapas: mapasDosNumeros(dados) };
  return painelHomepage(dados, comMapas).mapas.map(naLista(roundsPorDuelo(dados, comMapas)));
}

export function contasDoInicio(dados: Dados, filtro: FiltroBase, hoje: Date = new Date()): ContasDoInicio {
  const comMapas = { ...filtro, mapas: mapasDosNumeros(dados) };
  const painel = painelHomepage(dados, comMapas);
  const doDuelo = roundsPorDuelo(dados, comMapas);
  const mapas = painel.mapas.filter((m) => m.scrims > 0).map(naLista(doDuelo));
  const soma = (f: (m: PainelHomepage['mapas'][number]) => number) => painel.mapas.reduce((s, m) => s + f(m), 0);
  const opk = soma((m) => m.duelos.geral.opk);
  const opd = soma((m) => m.duelos.geral.opd);
  const porDia = graficoPorDia(dados, filtro, hoje);
  const noTempo = serieDaHomepage(dados, comMapas, { porDia })
    .filter((p) => p.dia !== null)
    .map((p) => ({ dia: p.dia!, atk: taxa(p.atk.w, p.atk.w + p.atk.l), def: taxa(p.def.w, p.def.w + p.def.l), duelos: duelosGanhos(p) }));
  const jogos = jogosDoInicio(dados, filtro, painel);
  const t = painel.totais;
  return {
    painel,
    totais: { vitorias: t.wins, empates: t.draws, derrotas: t.losses, total: t.total, winrate: t.total ? t.wins / t.total : 0 },
    atk: taxa(soma((m) => m.atk.w), soma((m) => m.atk.w + m.atk.l)),
    def: taxa(soma((m) => m.def.w), soma((m) => m.def.w + m.def.l)),
    duelos: duelosGanhos({ opk, opd }),
    porDuelo: porDuelo(doDuelo),
    porDia,
    noTempo,
    winrateNoTempo: winrateNoTempo(jogos, porDia),
    mapas,
    tira: jogos.slice(0, NA_TIRA).reverse(),
    naoContados: naoContados(dados, filtro),
    periodo: periodoDos(jogos),
  };
}

/**
 * O eixo do gráfico no tempo: com tudo entre 25% e 75% (o normal nos rounds de cada lado), só esse pedaço, para as linhas não virarem
 * uma risca no meio; senão, de 0 a 100%.
 */
export function eixoDoGrafico(valores: readonly (number | null)[]): { faixa: readonly [number, number]; marcas: readonly number[] } {
  const perto = valores.every((v) => v === null || (v >= 0.25 && v <= 0.75));
  return perto ? { faixa: [0.25, 0.75], marcas: [0.25, 0.5, 0.75] } : { faixa: [0, 1], marcas: [0, 0.25, 0.5, 0.75, 1] };
}

export { MINIMO_DE_ROUNDS_DO_MAPA };
