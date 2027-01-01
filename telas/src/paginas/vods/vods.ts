/**
 * A busca de VODs: o que casa com o texto digitado e o filtro e a ordem de cada coluna. Os filtros das outras telas (mapas, tier,
 * adversário e período) não valem aqui: quem filtra são as colunas.
 */
import { type Dados, diaISO, type MapaJogado, type Placar, tabelaDeMapas } from '../../../../shared/painel/src/index.ts';
import { nomesParaEscolher } from '../../../../shared/times';
import { outrosNomesDoMapa } from '../../componentes/mapas';
import type { Sentido } from '../../componentes/ordem';
import { CAMINHOS } from '../../nucleo/destinos';
import { comecoDosUltimos, diaValido, type FiltrosComuns, lerFiltros, soComuns, tiersMarcados } from '../../nucleo/filtros';
import { ehDeFora } from '../../nucleo/pool';
import { maisNovosPrimeiro } from '../inicio/contas';

/** Todos os scrims, do mais novo para o mais antigo, até o que ainda está sem tier na planilha. */
export const scrimsDaLista = (dados: Dados): MapaJogado[] => maisNovosPrimeiro(tabelaDeMapas(dados));

const simples = (texto: string): string =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** Os jeitos de escrever o dia: 01/05/31, 01/05/2031, 1/5/31, 1/5/2031 e 2031-01-05. */
function diasEscritos(dia: number): string[] {
  const iso = diaISO(dia);
  const [ano = '', mes = '', d = ''] = iso.split('-');
  const curto = ano.slice(2);
  const [m1, d1] = [String(Number(mes)), String(Number(d))];
  return [`${mes}/${d}/${curto}`, `${mes}/${d}/${ano}`, `${m1}/${d1}/${curto}`, `${m1}/${d1}/${ano}`, iso];
}

/** Cada palavra digitada tem que aparecer no adversário (o nome que o site mostra ou o da planilha), no mapa ou no começo da data. "vs" não conta. */
export function casaComABusca(jogo: MapaJogado, texto: string, nomes?: NomesDasChaves): boolean {
  const palavras = simples(texto)
    .split(/\s+/)
    .filter((p) => p && p !== 'vs');
  if (!palavras.length) return true;
  const escrito = simples([jogo.adversario, nomeExibido(jogo, nomes), jogo.mapa, ...outrosNomesDoMapa(jogo.mapa)].join(' '));
  const dias = jogo.dia === null ? [] : diasEscritos(jogo.dia);
  return palavras.every((p) => escrito.includes(p) || dias.some((d) => d.startsWith(p)));
}

/** Com menos letras que isto, a palavra digitada ainda não é o nome de um mapa. */
const LETRAS_DO_MAPA = 3;

/** Alguma palavra digitada é o nome deste mapa, ou o começo dele ("cons")? */
function mapaEscrito(mapa: string, texto: string): boolean {
  const partes = simples([mapa, ...outrosNomesDoMapa(mapa)].join(' ')).split(/\s+/);
  return simples(texto)
    .split(/\s+/)
    .some((p) => p.length >= LETRAS_DO_MAPA && partes.some((parte) => parte.startsWith(p)));
}

/* ---------------------------------------------------------------- filtro e ordem por coluna, como na planilha */

/** As colunas na ordem da Homepage da planilha. */
export const COLUNAS = ['data', 'adv', 'mapa', 'tier', 'atk', 'atkNossos', 'atkDeles', 'def', 'defNossos', 'defDeles', 'res'] as const;
export type ColunaDeVod = (typeof COLUNAS)[number];

export interface Ordem {
  coluna: ColunaDeVod;
  sentido: Sentido;
}

export interface EscolhaDeVods {
  /** O texto da busca, como foi digitado. */
  texto: string;
  ordem: Ordem;
  /** As chaves marcadas em cada coluna; coluna que não está aqui = todas. */
  filtros: Readonly<Partial<Record<ColunaDeVod, readonly string[]>>>;
}

/** O mais novo em cima, como na planilha. */
export const ORDEM_PADRAO: Ordem = { coluna: 'data', sentido: 'descending' };
export const SEM_ESCOLHA: EscolhaDeVods = { texto: '', ordem: ORDEM_PADRAO, filtros: {} };
/** A chave da célula vazia. */
export const VAZIA = '-';
/** A chave de "All Maps" na coluna Map: também os mapas de fora do pool competitivo. */
export const TODOS_OS_MAPAS = '*';

/* O período da coluna Date é uma chave como as outras: "30d" (os últimos 30 dias, contados de hoje) ou "2031-01-05..2031-02-01"
 * (uma ponta pode faltar). Marcado, é a única da coluna: ou o período, ou os meses e dias das caixinhas. */
export type PeriodoDaColuna = Pick<FiltrosComuns, 'periodo' | 'inicio' | 'fim'>;
export const SEM_PERIODO: PeriodoDaColuna = { periodo: '', inicio: '', fim: '' };
const ATE = '..';

/** "" = todo o período. */
export function chaveDoPeriodo({ periodo, inicio, fim }: PeriodoDaColuna): string {
  if (periodo) return `${periodo}d`;
  return inicio || fim ? `${inicio}${ATE}${fim}` : '';
}

export function periodoDaChave(chave: string): PeriodoDaColuna | null {
  if (chave === '7d' || chave === '30d') return { ...SEM_PERIODO, periodo: chave === '7d' ? '7' : '30' };
  if (!chave.includes(ATE)) return null;
  const [inicio = '', fim = ''] = chave.split(ATE).map(diaValido);
  return inicio || fim ? { ...SEM_PERIODO, inicio, fim } : null;
}

/** O período marcado na coluna Date; null = nenhum (nada marcado, ou meses e dias). */
export const periodoMarcado = (marcadas: readonly string[] = []): PeriodoDaColuna | null => marcadas.map(periodoDaChave).find((p) => p !== null) ?? null;

/** O scrim sem data não está em período nenhum. */
function noPeriodo(p: PeriodoDaColuna, hoje: Date): (j: MapaJogado) => boolean {
  const inicio = p.periodo ? comecoDosUltimos(Number(p.periodo), hoje) : p.inicio;
  return (j) => {
    if (j.dia === null) return false;
    const dia = diaISO(j.dia);
    return dia >= inicio && (!p.fim || dia <= p.fim);
  };
}

const RESULTADOS = ['W', 'T', 'L'] as const;
type Resultado = (typeof RESULTADOS)[number];

const daMetade = (m: Placar | null): string => (m ? `${m.nos}-${m.eles}` : VAZIA);

/** O placar do mapa: as duas metades somadas. */
export const placarDoMapa = (j: MapaJogado): Placar | null => (j.atk && j.def ? { nos: j.atk.nos + j.def.nos, eles: j.atk.eles + j.def.eles } : null);

/** Os quatro blocos de bans da planilha. */
export function bansDaColuna(j: MapaJogado, coluna: ColunaDeVod): string[] {
  const lista = coluna === 'atkNossos' ? j.bansAtk.nossos : coluna === 'atkDeles' ? j.bansAtk.deles : coluna === 'defNossos' ? j.bansDef.nossos : j.bansDef.deles;
  return lista.filter(Boolean);
}

export const ehDeBans = (coluna: ColunaDeVod): boolean => coluna.endsWith('Nossos') || coluna.endsWith('Deles');

const comVazia = (lista: readonly string[]): string[] => (lista.length ? [...lista] : [VAZIA]);

/**
 * As chaves de um scrim numa coluna. A data tem o mês e o dia ("2031-01" e "2031-01-05"); o resultado, a letra e a letra
 * com o placar ("W" e "W 8-4"); os bans, um operador por chave. Marcar qualquer uma delas mostra o scrim.
 */
export function chavesDe(coluna: ColunaDeVod, j: MapaJogado): string[] {
  switch (coluna) {
    case 'data': {
      if (j.dia === null) return [VAZIA];
      const iso = diaISO(j.dia);
      return [iso.slice(0, 7), iso];
    }
    case 'adv':
      return [j.adversario.toLowerCase() || VAZIA];
    case 'mapa':
      return [j.mapa.toLowerCase() || VAZIA];
    case 'tier':
      return [j.tier === null ? VAZIA : String(j.tier)];
    case 'atk':
      return [daMetade(j.atk)];
    case 'def':
      return [daMetade(j.def)];
    case 'res':
      return j.resultado === null ? [VAZIA] : [j.resultado, `${j.resultado} ${daMetade(placarDoMapa(j))}`];
    default:
      return comVazia([...new Set(bansDaColuna(j, coluna).map((b) => b.toUpperCase()))]);
  }
}

/** O que uma coluna deixa passar; null = tudo. */
function filtroDaColuna(coluna: ColunaDeVod, { filtros, texto }: EscolhaDeVods, hoje: Date): ((j: MapaJogado) => boolean) | null {
  const marcadas = filtros[coluna] ?? [];
  // sem nada marcado, os mapas são os do pool competitivo; o de fora aparece também para quem escreve o nome dele
  if (coluna === 'mapa' && !marcadas.length) return (j) => !ehDeFora(j.mapa) || mapaEscrito(j.mapa, texto);
  if (!marcadas.length || (coluna === 'mapa' && marcadas.includes(TODOS_OS_MAPAS))) return null;
  const periodo = coluna === 'data' ? periodoMarcado(marcadas) : null;
  return periodo ? noPeriodo(periodo, hoje) : (j) => chavesDe(coluna, j).some((c) => marcadas.includes(c));
}

/** O texto e as colunas juntos; `menos` = a coluna que não conta (a que está aberta mostra também o que ela mesma esconde). */
function filtroDaEscolha(escolha: EscolhaDeVods, hoje: Date, nomes?: NomesDasChaves, menos?: ColunaDeVod): (j: MapaJogado) => boolean {
  const passam = COLUNAS.flatMap((c) => (c === menos ? [] : (filtroDaColuna(c, escolha, hoje) ?? [])));
  return (j) => passam.every((passa) => passa(j)) && casaComABusca(j, escolha.texto, nomes);
}

const comparar = (a: number | string, b: number | string): number => (typeof a === 'string' || typeof b === 'string' ? String(a).localeCompare(String(b)) : a - b);

/** Por que valor a coluna ordena; null = célula vazia, que fica sempre no fim. */
function valorDaOrdem(coluna: ColunaDeVod, j: MapaJogado, nomes?: NomesDasChaves): number[] | string | null {
  const doPlacar = (p: Placar | null): number[] | null => (p ? [p.nos - p.eles, p.nos] : null);
  switch (coluna) {
    case 'data':
      return j.dia === null ? null : [j.dia];
    case 'adv':
      return nomeExibido(j, nomes) || null;
    case 'mapa':
      return j.mapa || null;
    case 'tier':
      return j.tier === null ? null : [j.tier];
    case 'atk':
      return doPlacar(j.atk);
    case 'def':
      return doPlacar(j.def);
    case 'res':
      return doPlacar(placarDoMapa(j));
    default:
      return bansDaColuna(j, coluna).join(' ') || null;
  }
}

/** Ordena pela coluna. O empate fica do mais novo para o mais antigo (a ordem em que a lista chega). */
export function ordenarVods(lista: readonly MapaJogado[], { coluna, sentido }: Ordem, nomes?: NomesDasChaves): MapaJogado[] {
  const s = sentido === 'ascending' ? 1 : -1;
  return lista
    .map((j) => ({ j, v: valorDaOrdem(coluna, j, nomes) }))
    .sort((a, b) => {
      if (a.v === null || b.v === null) return Number(a.v === null) - Number(b.v === null);
      if (typeof a.v === 'string' || typeof b.v === 'string') return s * comparar(String(a.v), String(b.v));
      const [x, y] = [a.v, b.v];
      const i = x.findIndex((n, k) => n !== y[k]);
      return i < 0 ? 0 : s * (x[i]! - y[i]!);
    })
    .map(({ j }) => j);
}

/** A lista que a tela mostra: o texto, o que está marcado em cada coluna e a ordem. */
export const buscarVods = (lista: readonly MapaJogado[], escolha: EscolhaDeVods, hoje: Date = new Date(), nomes?: NomesDasChaves): MapaJogado[] =>
  ordenarVods(lista.filter(filtroDaEscolha(escolha, hoje, nomes)), escolha.ordem, nomes);

/** O nome que o site mostra de cada adversário e de cada mapa; a chave é o da planilha, em minúsculas. */
export type NomesDasChaves = Readonly<Record<'adv' | 'mapa', ReadonlyMap<string, string>>>;

export function nomesDasChaves(mapas: readonly MapaJogado[], nomeDe: (time: string) => string = (time) => time): NomesDasChaves {
  const adv = nomesParaEscolher(
    mapas.map((j) => j.adversario),
    nomeDe,
  );
  const mapa = new Map<string, string>();
  for (const j of mapas) {
    if (!mapa.has(j.mapa.toLowerCase())) mapa.set(j.mapa.toLowerCase(), j.mapa);
  }
  return { adv, mapa };
}

const nomeExibido = ({ adversario }: MapaJogado, nomes?: NomesDasChaves): string => nomes?.adv.get(adversario.toLowerCase()) ?? adversario;

export const nomeDaChave = (nomes: NomesDasChaves, coluna: ColunaDeVod, chave: string): string => (coluna === 'adv' || coluna === 'mapa' ? (nomes[coluna].get(chave) ?? chave) : chave);

export interface OpcaoDaColuna {
  chave: string;
  /** O nome do adversário ou do mapa, como aparece; nas outras colunas a tela escreve a chave. */
  nome: string;
  /** Quantos scrims têm esta chave, contando os outros filtros. */
  n: number;
  /** Os dias do mês; os placares da vitória. */
  filhos: OpcaoDaColuna[];
}

function ordemDasOpcoes(coluna: ColunaDeVod): (a: OpcaoDaColuna, b: OpcaoDaColuna) => number {
  const placar = (chave: string): [number, number] => {
    const [nos = 0, eles = 0] = (chave.split(' ').at(-1) ?? '').split('-').map(Number);
    return [nos - eles, nos];
  };
  const doPlacar = (a: OpcaoDaColuna, b: OpcaoDaColuna): number => {
    const [x, y] = [placar(a.chave), placar(b.chave)];
    return y[0] - x[0] || y[1] - x[1];
  };
  if (coluna === 'data') return (a, b) => b.chave.localeCompare(a.chave);
  if (coluna === 'atk' || coluna === 'def') return doPlacar;
  if (coluna === 'res')
    return (a, b) => (a.chave.includes(' ') ? doPlacar(a, b) : RESULTADOS.indexOf(a.chave as Resultado) - RESULTADOS.indexOf(b.chave as Resultado));
  return (a, b) => a.nome.localeCompare(b.nome);
}

/**
 * O que dá para marcar numa coluna: só o que existe com os outros filtros ligados, como na planilha. O que já está
 * marcado fica na lista mesmo sem nenhum scrim, para poder ser desmarcado. A célula vazia vai para o fim.
 */
export function opcoesDaColuna(lista: readonly MapaJogado[], escolha: EscolhaDeVods, coluna: ColunaDeVod, nomes: NomesDasChaves, hoje: Date = new Date()): OpcaoDaColuna[] {
  const todas = new Map<string, OpcaoDaColuna>();
  const pegar = (chave: string): OpcaoDaColuna => {
    let o = todas.get(chave);
    if (!o) todas.set(chave, (o = { chave, nome: nomeDaChave(nomes, coluna, chave), n: 0, filhos: [] }));
    return o;
  };
  const comGrupo = coluna === 'data' || coluna === 'res';
  const raizes = new Set<OpcaoDaColuna>();
  const contar = (chaves: readonly string[], quanto: number): void => {
    if (!comGrupo) {
      for (const c of chaves) {
        const o = pegar(c);
        o.n += quanto;
        raizes.add(o);
      }
      return;
    }
    const [grupo = VAZIA, filho] = chaves;
    const pai = pegar(grupo);
    pai.n += quanto;
    raizes.add(pai);
    if (!filho) return;
    const novo = !todas.has(filho);
    const o = pegar(filho);
    o.n += quanto;
    if (novo) pai.filhos.push(o);
  };
  for (const j of lista.filter(filtroDaEscolha(escolha, hoje, nomes, coluna))) contar(chavesDe(coluna, j), 1);

  // o período e "All Maps" têm o lugar deles, fora da lista
  const naLista = (c: string): boolean => !todas.has(c) && !(coluna === 'data' && periodoDaChave(c)) && !(coluna === 'mapa' && c === TODOS_OS_MAPAS);
  for (const c of (escolha.filtros[coluna] ?? []).filter(naLista)) {
    const grupo = coluna === 'data' ? c.slice(0, 7) : coluna === 'res' ? c.slice(0, 1) : c;
    contar(comGrupo && grupo !== c ? [grupo, c] : [c], 0);
  }
  const ordem = ordemDasOpcoes(coluna);
  // "?" (ban desconhecido) e a vazia ficam no fim
  const noFim = ({ chave }: OpcaoDaColuna): number => (chave === VAZIA ? 2 : chave === '?' ? 1 : 0);
  for (const o of raizes) o.filhos.sort(ordem);
  return [...raizes].sort((a, b) => noFim(a) - noFim(b) || ordem(a, b));
}

/** Um mês com todos os dias dele, ou um resultado com todos os placares. */
export interface GrupoDeOpcoes {
  chave: string;
  filhos: readonly string[];
}

/** O grupo inteiro, com o que os outros filtros estão escondendo. */
export function grupoInteiro(mapas: readonly MapaJogado[], coluna: ColunaDeVod, chave: string): GrupoDeOpcoes {
  const filhos = new Set<string>();
  for (const j of mapas) {
    const [grupo, filho] = chavesDe(coluna, j);
    if (grupo === chave && filho) filhos.add(filho);
  }
  return { chave, filhos: [...filhos] };
}

/**
 * Marca ou desmarca uma opção; `grupo` é o dela (ou ela mesma, no mês). Marcar o mês solta os dias dele, que já estão
 * dentro; tirar um dia do mês marcado deixa os outros, até os que não estão à vista. Desmarcar a última volta para "todas".
 * O período e "All Maps" saem quando se marca uma caixinha.
 */
export function marcar(todas: readonly string[], chave: string, grupo?: GrupoDeOpcoes): string[] {
  const marcadas = todas.filter((c) => c !== TODOS_OS_MAPAS && !periodoDaChave(c));
  const estava = marcadas.includes(chave);
  if (grupo?.chave === chave) {
    const fora = marcadas.filter((c) => c !== chave && !grupo.filhos.includes(c));
    return estava ? fora : [...fora, chave];
  }
  if (grupo && marcadas.includes(grupo.chave)) return [...marcadas.filter((c) => c !== grupo.chave), ...grupo.filhos.filter((f) => f !== chave)];
  return estava ? marcadas.filter((c) => c !== chave) : [...marcadas, chave];
}

/* ---------------------------------------------------------------- no endereço */

/** O nome de cada coluna no endereço. Vários valores vão com vírgula. */
const NO_ENDERECO: Readonly<Record<ColunaDeVod, string>> = {
  data: 'vdia',
  adv: 'vadv',
  mapa: 'vmapa',
  tier: 'vtier',
  atk: 'vatk',
  atkNossos: 'vbanatk',
  atkDeles: 'vbanatkeles',
  def: 'vdef',
  defNossos: 'vbandef',
  defDeles: 'vbandefeles',
  res: 'vres',
};
const ORDEM_NO_ENDERECO = 'ord';
const TEXTO_NO_ENDERECO = 'q';

const juntar = (valores: readonly string[]): string => valores.map((v) => v.replaceAll('%', '%25').replaceAll(',', '%2C')).join(',');
const separar = (texto: string): string[] => [...new Set(texto.split(',').map((v) => v.replaceAll('%2C', ',').replaceAll('%25', '%').trim()).filter(Boolean))];

/** Um período no endereço vale sozinho; o que está mal escrito não conta. */
function soUmPeriodo(chaves: readonly string[]): string[] {
  const periodo = periodoMarcado(chaves);
  return periodo ? [chaveDoPeriodo(periodo)] : chaves.filter((c) => !c.includes(ATE));
}

export function lerEscolha(busca: string): EscolhaDeVods {
  const p = new URLSearchParams(busca);
  const filtros: Partial<Record<ColunaDeVod, string[]>> = {};
  for (const coluna of COLUNAS) {
    const escritos = separar(p.get(NO_ENDERECO[coluna]) ?? '').map((v) => (coluna === 'adv' || coluna === 'mapa' ? v.toLowerCase() : v));
    const valores = coluna === 'data' ? soUmPeriodo(escritos) : escritos;
    if (valores.length) filtros[coluna] = valores;
  }
  const [coluna, sentido] = (p.get(ORDEM_NO_ENDERECO) ?? '').split('.');
  const conhecida = COLUNAS.find((c) => c === coluna);
  const ordem: Ordem = conhecida ? { coluna: conhecida, sentido: sentido === 'desc' ? 'descending' : 'ascending' } : ORDEM_PADRAO;
  return { texto: (p.get(TEXTO_NO_ENDERECO) ?? '').trim(), ordem, filtros };
}

/** Escreve a escolha numa busca, sem mexer no resto dela. O que é padrão não aparece. */
export function escreverEscolha(e: EscolhaDeVods, busca = ''): string {
  const p = new URLSearchParams(busca);
  const por = (nome: string, valor: string): void => {
    if (valor) p.set(nome, valor);
    else p.delete(nome);
  };
  por(TEXTO_NO_ENDERECO, e.texto.trim());
  for (const coluna of COLUNAS) por(NO_ENDERECO[coluna], juntar(e.filtros[coluna] ?? []));
  const padrao = e.ordem.coluna === ORDEM_PADRAO.coluna && e.ordem.sentido === ORDEM_PADRAO.sentido;
  por(ORDEM_NO_ENDERECO, padrao ? '' : `${e.ordem.coluna}.${e.ordem.sentido === 'descending' ? 'desc' : 'asc'}`);
  const texto = p.toString();
  return texto ? `?${texto}` : '';
}

/**
 * A VODs só com os scrims de um resultado (W, T ou L), nos mesmos mapas, período, adversários e tiers da tela em que a pessoa
 * está: a lista de lá tem os scrims que o número daqui contou. `busca`: a da tela, com os filtros comuns; `mapas`: os escolhidos um
 * a um (vazio = o pool, ou todos).
 */
export function enderecoDosScrims({ mapas: scrims }: Dados, busca: string, mapas: readonly string[], resultado: Resultado, hoje: Date = new Date()): string {
  const f = lerFiltros(busca);
  const periodo = chaveDoPeriodo(f);
  const escolha: EscolhaDeVods = {
    ...SEM_ESCOLHA,
    filtros: {
      res: [resultado],
      ...(periodo && { data: [periodo] }),
      mapa: mapas.length ? mapas.map((m) => m.toLowerCase()) : f.foraDoPool ? [TODOS_OS_MAPAS] : [],
      // como nas contas: com adversário escolhido o tier não vale
      ...(f.porAdversario ? { adv: f.adversarios.map((a) => a.toLowerCase()) } : { tier: tiersMarcados(f.tiers).map(String) }),
    },
  };
  // o scrim ainda sem tier na planilha não entra nas contas, e sem nada marcado ele apareceria na lista
  const sobra = !f.porAdversario && !escolha.filtros.tier?.length && scrims.some((j) => j.tier === null && filtroDaEscolha(escolha, hoje)(j));
  const certa = sobra ? { ...escolha, filtros: { ...escolha.filtros, tier: ['1', '2', '3'] } } : escolha;
  return CAMINHOS.vods + escreverEscolha(certa, soComuns(busca));
}
