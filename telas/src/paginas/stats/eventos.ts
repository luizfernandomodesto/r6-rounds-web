/**
 * Os eventos dos stats. A fonte dá só o endereço deles ("north-america-league/stage-1") e soma os números por evento, sem a data de partida
 * nenhuma: os dias de cada um estão aqui, e escolher um período é escolher os eventos que tiveram jogo nele.
 */
import { lerDia } from '../../../../shared/painel/src/index.ts';

export interface Evento {
  slug: string;
  /** A liga ("North America League"); '' nos torneios internacionais. */
  liga: string;
  /** Dentro da liga: "Stage 1". No torneio, o nome dele. */
  nome: string;
  /** "North America League, Stage 1". */
  inteiro: string;
  /** Para onde não cabe o nome: a etapa, ou a sigla do torneio. */
  curto: string;
  /** "stage-1", igual em todas as ligas; '' nos torneios. */
  etapa: string;
  /** O primeiro e o último dia de jogo; null = evento novo, que ainda não está na lista daqui. */
  dias: readonly [inicio: number, fim: number] | null;
}

const LIGAS: Readonly<Record<string, string>> = {
  'asia-pacific-league-apac-n': 'APAC League North',
  'asia-pacific-league-asia': 'APAC League Asia',
  'asia-pacific-league-oce': 'APAC League Oceania',
  'cn-league': 'China League',
  'europe-mena-league': 'Europe MENA League',
  'north-america-league': 'North America League',
  'south-america-league': 'South America League',
};
const INTERNACIONAIS = 'standalone';
const SIGLAS: Readonly<Record<string, string>> = {
  'esports-world-cup': 'EWC',
  'osaka-major': 'Osaka',
  'salt-lake-city-major': 'Salt Lake',
  'six-invitational-2026': 'SI 2026',
};

/** Temporada de 2026. Evento novo entra aqui; sem isto ele aparece em tudo, menos quando se escolhem datas. */
const DIAS: Readonly<Record<string, readonly [string, string]>> = {
  'standalone/six-invitational-2026': ['2026-02-02', '2026-02-15'],
  'asia-pacific-league-apac-n/kickoff': ['2026-03-27', '2026-04-27'],
  'asia-pacific-league-asia/kickoff': ['2026-03-28', '2026-05-01'],
  'asia-pacific-league-oce/kickoff': ['2026-03-29', '2026-04-26'],
  'europe-mena-league/kickoff': ['2026-03-30', '2026-04-23'],
  'south-america-league/kickoff': ['2026-03-31', '2026-04-21'],
  'north-america-league/kickoff': ['2026-04-01', '2026-04-27'],
  'cn-league/kickoff': ['2026-04-11', '2026-04-26'],
  'standalone/salt-lake-city-major': ['2026-05-08', '2026-05-17'],
  'cn-league/stage-1': ['2026-06-05', '2026-07-19'],
  'asia-pacific-league-oce/stage-1': ['2026-06-08', '2026-07-17'],
  'europe-mena-league/stage-1': ['2026-06-08', '2026-07-14'],
  'asia-pacific-league-asia/stage-1': ['2026-06-10', '2026-07-18'],
  'north-america-league/stage-1': ['2026-06-10', '2026-07-17'],
  'asia-pacific-league-apac-n/stage-1': ['2026-06-12', '2026-07-19'],
  'south-america-league/stage-1': ['2026-06-13', '2026-07-22'],
  'standalone/esports-world-cup': ['2026-08-04', '2026-08-15'],
  'asia-pacific-league-oce/stage-2': ['2026-09-03', '2026-10-11'],
  'asia-pacific-league-asia/stage-2': ['2026-09-04', '2026-10-23'],
  'cn-league/stage-2': ['2026-09-04', '2026-10-18'],
  'asia-pacific-league-apac-n/stage-2': ['2026-09-05', '2026-10-24'],
  'south-america-league/stage-2': ['2026-09-05', '2026-10-13'],
  'europe-mena-league/stage-2': ['2026-09-07', '2026-10-15'],
  'north-america-league/stage-2': ['2026-09-09', '2026-10-16'],
  'standalone/osaka-major': ['2026-11-06', '2026-11-15'],
};

const comMaiusculas = (slug: string): string => slug.split(/[-_]/).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');

export const nomeDaEtapa = comMaiusculas;

function lerEvento(slug: string): Evento {
  const corte = slug.lastIndexOf('/');
  const [onde, qual] = corte < 0 ? [INTERNACIONAIS, slug] : [slug.slice(0, corte), slug.slice(corte + 1)];
  const nome = comMaiusculas(qual);
  const internacional = onde === INTERNACIONAIS;
  const liga = internacional ? '' : (LIGAS[onde] ?? comMaiusculas(onde));
  const [inicio, fim] = DIAS[slug]?.map(lerDia) ?? [];
  return {
    slug,
    liga,
    nome,
    inteiro: internacional ? nome : `${liga}, ${nome}`,
    curto: internacional ? (SIGLAS[qual] ?? nome) : nome,
    etapa: internacional ? '' : qual,
    dias: typeof inicio === 'number' && typeof fim === 'number' ? [inicio, fim] : null,
  };
}

/** Na ordem em que aconteceram; os sem data no fim, pelo nome. */
export const lerEventos = (slugs: readonly string[]): Evento[] =>
  slugs.map(lerEvento).sort((a, b) => (a.dias?.[0] ?? Infinity) - (b.dias?.[0] ?? Infinity) || (a.dias?.[1] ?? 0) - (b.dias?.[1] ?? 0) || a.slug.localeCompare(b.slug));

/** As etapas das ligas ("kickoff", "stage-1"...), na ordem do ano. */
export const etapasDe = (eventos: readonly Evento[]): string[] => [...new Set(eventos.flatMap((e) => e.etapa || []))];

/** Um período: uma etapa em todas as ligas, só os torneios, ou de um dia a outro ("" = sem limite). */
export interface Periodo {
  etapa: string;
  inicio: string;
  fim: string;
}
export const SO_INTERNACIONAIS = 'internacionais';

/** O evento tem jogo no período? Basta um dia: os números dele vêm somados, e não há como cortar no meio. */
function noPeriodo(e: Evento, { etapa, inicio, fim }: Periodo): boolean {
  if (etapa) return etapa === SO_INTERNACIONAIS ? e.etapa === '' : e.etapa === etapa;
  const [de, ate] = [lerDia(inicio), lerDia(fim)];
  if (de === null && ate === null) return true;
  return e.dias !== null && (de === null || e.dias[1] >= de) && (ate === null || e.dias[0] <= ate);
}

/** Os que contam: os marcados (nenhum = todos) que estão no período. */
export const escolherEventos = (eventos: readonly Evento[], marcados: readonly string[], periodo: Periodo): Evento[] =>
  eventos.filter((e) => (marcados.length === 0 || marcados.includes(e.slug)) && noPeriodo(e, periodo));

/** Do primeiro ao último dia de jogo deles. */
export const diasDe = (eventos: readonly Evento[]): number[] => {
  const dias = eventos.flatMap((e) => e.dias ?? []);
  return dias.length ? [Math.min(...dias), Math.max(...dias)] : [];
};
