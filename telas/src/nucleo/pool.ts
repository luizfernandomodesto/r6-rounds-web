/**
 * O pool competitivo: por padrão o site só mostra os mapas dele. Os outros (hoje, o Consulate) entram com "All maps", que
 * fica no endereço (?fora=1) e acompanha a pessoa de tela em tela, ou escolhendo o mapa pelo nome (?mapa=Labs,Lair mostra só
 * esses). O pool é o do catálogo (os mapas da Homepage). Na busca de VODs a coluna Map segue a mesma regra (paginas/vods/vods.ts).
 */
import type { Remessa, TabelaCrua } from '../../../shared/contrato';
import { CATALOGO, type Dados, type Round } from '../../../shared/painel/src/index.ts';
import { CAMINHOS, semBarraNoFim } from './destinos';
import { escreverFiltros, lerFiltros, SEM_FILTRO } from './filtros';

const DO_POOL: ReadonlyMap<string, string> = new Map(CATALOGO.filter((m) => m.naHomepage).map((m) => [m.nome.toLowerCase(), m.nome]));

/** Linha sem o nome do mapa não é de um mapa de fora: continua aparecendo. */
export const ehDeFora = (mapa: string): boolean => mapa !== '' && !DO_POOL.has(mapa.toLowerCase());

/** O round "NOT IN THE VOD" ou "Not Played" tem esse texto no lugar do mapa: conta como linha sem mapa. */
const mapaDoRound = (r: Round): string => (r.situacao === 'normal' ? r.mapa : '');

/** Todos os mapas dos dados, de A a Z. */
export function mapasDosDados(dados: Dados): string[] {
  const nomes = new Map<string, string>();
  for (const mapa of [...dados.mapas.map((m) => m.mapa), ...dados.rounds.map(mapaDoRound)]) if (mapa && !nomes.has(mapa.toLowerCase())) nomes.set(mapa.toLowerCase(), mapa);
  return [...nomes.values()].sort((a, b) => a.localeCompare(b));
}

/** Os mapas dos dados que não estão no pool, de A a Z. */
export const mapasDeFora = (dados: Dados): string[] => mapasDosDados(dados).filter(ehDeFora);

/** Os mapas que entram nos números: os do pool e mais os de fora que estiverem nos dados. */
export const mapasDosNumeros = (dados: Dados): string[] => [...DO_POOL.values(), ...mapasDeFora(dados)];

/** Os dados só com os mapas que passam. Cada evento continua apontando para o round dele. Nada a tirar = os mesmos dados. */
export function soDosMapas(dados: Dados, passa: (mapa: string) => boolean): Dados {
  if ([...dados.mapas, ...dados.eventos].every((x) => passa(x.mapa)) && dados.rounds.every((r) => passa(mapaDoRound(r)))) return dados;
  const novaPosicao = new Map<number, number>();
  const rounds = dados.rounds.filter((r, i) => {
    if (!passa(mapaDoRound(r))) return false;
    novaPosicao.set(i, novaPosicao.size);
    return true;
  });
  return {
    ...dados,
    rounds,
    mapas: dados.mapas.filter((m) => passa(m.mapa)),
    eventos: dados.eventos
      .filter((e) => passa(e.mapa) && (e.round === null || novaPosicao.has(e.round)))
      .map((e) => ({ ...e, round: e.round === null ? null : (novaPosicao.get(e.round) ?? null) })),
  };
}

/** Só os mapas marcados, escritos com maiúsculas ou não; nenhum marcado = os mesmos dados. */
export function soDosMarcados(dados: Dados, marcados: readonly string[]): Dados {
  const nomes = new Set(marcados.map((m) => m.toLowerCase()));
  return nomes.size ? soDosMapas(dados, (mapa) => nomes.has(mapa.toLowerCase())) : dados;
}

export const soDoPool = (dados: Dados): Dados => soDosMapas(dados, (mapa) => !ehDeFora(mapa));

function semLinhas(tabela: TabelaCrua, fora: ReadonlySet<number>): TabelaCrua {
  return { ...tabela, linhas: tabela.linhas.map((l, i) => (fora.has(tabela.primeiraLinha + i) ? [] : l)) };
}

/** As abas cruas sem as linhas que `soDosMapas` tirou (ficam em branco, para o número das outras não mudar). */
export function tabelasDosMapas(tabelas: Remessa['tabelas'], dados: Dados, menos: Dados): Remessa['tabelas'] {
  if (dados === menos) return tabelas;
  const tiradas = (todas: readonly { linha: number }[], ficaram: readonly { linha: number }[]): Set<number> => {
    const fora = new Set(todas.map((x) => x.linha));
    for (const x of ficaram) fora.delete(x.linha);
    return fora;
  };
  return {
    mapas: semLinhas(tabelas.mapas, tiradas(dados.mapas, menos.mapas)),
    rounds: semLinhas(tabelas.rounds, tiradas(dados.rounds, menos.rounds)),
    eventos: semLinhas(tabelas.eventos, tiradas(dados.eventos, menos.eventos)),
  };
}

/* ---------------------------------------------------------------- o que o endereço pede */

/** O nome no endereço dos mapas escolhidos um a um ("?mapa=Labs,Lair"). Não passa de uma aba para a outra. */
export const MAPAS_NO_ENDERECO = 'mapa';

/** O que só vale com os mapas escolhidos: o bomb, o scrim e a strat. Mudaram os mapas, saem. */
const DO_MAPA = ['bomb', 'sd', 'sc', 'sv', 'strat'] as const;

/** Os mapas escolhidos um a um, em minúsculas. */
export const mapasPedidos = (busca: string): string[] => [
  ...new Set(
    (new URLSearchParams(busca).get(MAPAS_NO_ENDERECO) ?? '')
      .split(',')
      .map((m) => m.trim().toLowerCase())
      .filter(Boolean),
  ),
];

/**
 * As telas de Maps e a de Players recebem também os mapas que não estão marcados: é deles que saem a lista por winrate, a de adversários e o
 * mais jogado, quando o endereço não diz o mapa, e o Rating de um jogador em cada mapa. O resto da tela, ela mesma corta. Nas outras telas,
 * `mapa` corta os dados.
 */
const COM_OS_OUTROS: readonly string[] = [CAMINHOS.mapas, CAMINHOS.todosOsMapas, CAMINHOS.jogadores];

/** Que mapas uma tela recebe: todos (não corta nada), o pool e mais os pedidos, ou só os pedidos. */
export interface Corte {
  modo: 'todos' | 'pool' | 'pedidos';
  /** Em minúsculas. */
  mapas: readonly string[];
}

/** As telas que recebem todos os mapas, seja qual for o endereço. */
const SEM_CORTE: readonly string[] = [CAMINHOS.round, CAMINHOS.vods];

/** O corte que o endereço pede. Mapa que não existe nos dados não conta. */
export function corteDoEndereco(caminho: string, busca: string, existem: readonly string[]): Corte {
  // a Home não tem filtro: os do endereço são das outras telas, e só passam por ela
  if (semBarraNoFim(caminho) === CAMINHOS.inicio) return { modo: 'pool', mapas: [] };
  // o round aberto é um só, venha de onde vier; na busca de VODs quem escolhe os mapas é a coluna Map
  if (SEM_CORTE.includes(semBarraNoFim(caminho))) return { modo: 'todos', mapas: [] };
  const nomes = new Set(existem.map((m) => m.toLowerCase()));
  const mapas = mapasPedidos(busca).filter((m) => nomes.has(m));
  if (mapas.length && !COM_OS_OUTROS.includes(semBarraNoFim(caminho))) return { modo: 'pedidos', mapas };
  return { modo: lerFiltros(busca).foraDoPool ? 'todos' : 'pool', mapas };
}

export const passaNoCorte =
  ({ modo, mapas }: Corte) =>
  (mapa: string): boolean =>
    modo === 'todos' || mapas.includes(mapa.toLowerCase()) || (modo === 'pool' && !ehDeFora(mapa));

/** A busca com outros mapas escolhidos (lista vazia = nenhum em particular) e o pool ou todos. */
export function comMapas(busca: string, mapas: readonly string[], todos: boolean): string {
  const p = new URLSearchParams(busca);
  for (const nome of DO_MAPA) p.delete(nome);
  if (mapas.length) p.set(MAPAS_NO_ENDERECO, mapas.join(','));
  else p.delete(MAPAS_NO_ENDERECO);
  return escreverFiltros({ ...lerFiltros(busca), foraDoPool: todos }, p.toString());
}

/** A busca sem os filtros comuns e sem os mapas escolhidos, menos os que têm que ficar. */
export const semFiltros = (busca: string, ficam: readonly string[] = []): string => escreverFiltros(SEM_FILTRO, comMapas(busca, ficam, false));
