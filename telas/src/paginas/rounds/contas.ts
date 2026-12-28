/**
 * O que as telas de Rounds mostram: quais rounds entram, os números da faixa, os duelos e como um round é
 * endereçado no link. Só escolhe e conta; as regras de cada linha são as do motor (shared/painel).
 */
import { comMenosRounds, type Duelo, type FiltroDeDuelos, jogosDeMapa, listaDeDuelos, roundsDaAnalise } from '../../../../shared/painel/src/analises/index.ts';
import { type Dados, diaISO, type Lado, type Resultado, type Round } from '../../../../shared/painel/src/index.ts';
import { marcadasEm } from '../../componentes/marcadas';
import { CAMINHOS, semBarraNoFim } from '../../nucleo/destinos';
import { enderecoCom, type FiltrosComuns, paraAsContas, semEscolhaDeTime } from '../../nucleo/filtros';

/** Os filtros só das telas de Rounds; vão no endereço da página. "" = todos. */
export interface FiltroDeRoundsDaTela {
  mapa: string;
  lado: Lado | '';
  res: Resultado | '';
  /** Os marcados, separados por vírgula ("(Bank) CEO,(Bank) Tellers"). */
  bomb: string;
  strat: string;
}

export const resultadoDaTela = (v: string): Resultado | '' => (v === 'W' || v === 'L' ? v : '');

/**
 * Os filtros comuns do jeito das listas: sem tier nem adversário escolhido, entra também o round que ainda está
 * sem tier na planilha (senão a lista esconderia os scrims mais novos).
 */
export function filtroBase(f: FiltrosComuns) {
  const base = paraAsContas(f);
  return semEscolhaDeTime(f) ? { inicio: base.inicio, fim: base.fim, porAdversario: true, adversario: '' } : base;
}

/** Do scrim mais novo ao mais antigo; dentro dele, do último round ao primeiro (a ordem da aba, ao contrário). */
function maisNovos(dados: Dados, indices: number[]): number[] {
  return indices.sort((a, b) => (dados.rounds[b]!.dia ?? 0) - (dados.rounds[a]!.dia ?? 0) || b - a);
}

/** Maiúscula não conta: na planilha a mesma strat aparece escrita dos dois jeitos. */
const mesmaStrat = (r: Round, strat: string): boolean => !strat || r.strat.toLowerCase() === strat.toLowerCase();

/** O filtro dos rounds sem bomb na planilha: a célula vazia ou com "?". */
export const SEM_BOMB = '?';
/** Se o round é de um dos bombs marcados; nenhum marcado = todos. O motor só filtra por um, então isto se confere por cima dele. */
export function dosBombs(marcados: string): (r: { bomb: string }) => boolean {
  const pedidos = new Set(marcadasEm(marcados.toLowerCase()));
  return (r) => !pedidos.size || pedidos.has((r.bomb || SEM_BOMB).toLowerCase());
}
/** Os dados só com os rounds dos bombs marcados, para as contas por round. */
export const roundsDosBombs = (dados: Dados, marcados: string): Dados => (marcados ? comMenosRounds(dados, dosBombs(marcados)) : dados);

/** Os rounds dos filtros (sem o de resultado: a faixa conta W e L), mais novos primeiro. `so` = os de um scrim. */
export function roundsDosFiltros(dados: Dados, comuns: FiltrosComuns, p: Omit<FiltroDeRoundsDaTela, 'res'>, so: ReadonlySet<number> | null = null): number[] {
  const noBomb = dosBombs(p.bomb);
  const lista = roundsDaAnalise(dados, { ...filtroBase(comuns), mapa: p.mapa, lado: p.lado }).filter((i) => {
    const r = dados.rounds[i]!;
    return mesmaStrat(r, p.strat) && noBomb(r);
  });
  return maisNovos(dados, so ? lista.filter((i) => so.has(i)) : lista);
}

export const comResultado = (dados: Dados, indices: readonly number[], res: Resultado | ''): readonly number[] =>
  res ? indices.filter((i) => dados.rounds[i]!.resultado === res) : indices;

export interface Parte {
  w: number;
  n: number;
}

export interface Faixa {
  total: Parte;
  atk: Parte;
  def: Parte;
  /** Primeiros duelos ganhos (OPK) sobre os marcados. */
  duelos: Parte;
  /** Os últimos rounds com resultado, do mais antigo para o mais novo. */
  ultimos: number[];
}

export const NA_FAIXA = 20;

export function faixaDosRounds(dados: Dados, indices: readonly number[]): Faixa {
  const total: Parte = { w: 0, n: 0 };
  const atk: Parte = { w: 0, n: 0 };
  const def: Parte = { w: 0, n: 0 };
  const duelos: Parte = { w: 0, n: 0 };
  const ultimos: number[] = [];
  for (const i of indices) {
    const r = dados.rounds[i]!;
    // round sem o lado preenchido não entra nos primeiros duelos, como na conta da Homepage da planilha
    if (r.duelo && r.lado) {
      duelos.n++;
      if (r.duelo === 'OPK') duelos.w++;
    }
    if (!r.resultado) continue;
    const ganhou = r.resultado === 'W' ? 1 : 0;
    total.n++;
    total.w += ganhou;
    const lado = r.lado === 'atk' ? atk : r.lado === 'def' ? def : null;
    if (lado) {
      lado.n++;
      lado.w += ganhou;
    }
    if (ultimos.length < NA_FAIXA) ultimos.push(i);
  }
  return { total, atk, def, duelos, ultimos: ultimos.reverse() };
}

/** Os mapas e os bombs que existem nos dados, para os seletores. */
export function mapasEBombsDosDados(dados: Dados): Map<string, string[]> {
  const mapas = new Map<string, Set<string>>();
  for (const r of dados.rounds) {
    if (!r.mapa || r.situacao !== 'normal') continue;
    let bombs = mapas.get(r.mapa);
    if (!bombs) mapas.set(r.mapa, (bombs = new Set()));
    if (r.bomb && r.bomb !== '?') bombs.add(r.bomb);
  }
  return new Map([...mapas].sort(([a], [b]) => a.localeCompare(b)).map(([m, b]) => [m, [...b].sort((x, y) => x.localeCompare(y))]));
}

// ---------------------------------------------------------------- duelos

export interface FiltroDeDuelosDaTela extends FiltroDeRoundsDaTela {
  jogador: string;
  tipo: 'kill' | 'morte' | '';
  situacao: NonNullable<FiltroDeDuelos['situacao']>;
  /** Só os primeiros duelos. */
  primeiros: boolean;
  operador: string;
}

export const tipoDaTela = (v: string): 'kill' | 'morte' | '' => (v === 'kill' || v === 'morte' ? v : '');
export const situacaoDaTela = (v: string): FiltroDeDuelosDaTela['situacao'] => (v === 'vantagem' || v === 'igual' || v === 'desvantagem' ? v : '');

/** Os duelos dos filtros, sem o de tipo (a faixa conta kills e mortes), mais novos primeiro. */
export function duelosDosFiltros(dados: Dados, comuns: FiltrosComuns, p: Omit<FiltroDeDuelosDaTela, 'tipo'>): Duelo[] {
  const lista = listaDeDuelos(dados, {
    ...filtroBase(comuns),
    mapa: p.mapa,
    lado: p.lado,
    resultado: p.res,
    jogador: p.jogador,
    situacao: p.situacao,
    operador: p.operador,
  });
  const noBomb = dosBombs(p.bomb);
  const filtrada = lista.filter((d) => {
    const r = dados.rounds[d.round]!;
    return (!p.primeiros || d.abertura !== null) && mesmaStrat(r, p.strat) && noBomb(r);
  });
  return filtrada.sort((a, b) => (b.dia ?? 0) - (a.dia ?? 0));
}

export interface FaixaDeDuelos {
  kills: number;
  mortes: number;
  primeirasKills: number;
  primeirasMortes: number;
  situacao: { vantagem: number; igual: number; desvantagem: number };
  rounds: number;
}

export function faixaDosDuelos(lista: readonly Duelo[]): FaixaDeDuelos {
  const f: FaixaDeDuelos = { kills: 0, mortes: 0, primeirasKills: 0, primeirasMortes: 0, situacao: { vantagem: 0, igual: 0, desvantagem: 0 }, rounds: 0 };
  const rounds = new Set<number>();
  for (const d of lista) {
    rounds.add(d.round);
    if (d.tipo === 'kill') {
      f.kills++;
      if (d.abertura === 'OPK') f.primeirasKills++;
    } else {
      f.mortes++;
      if (d.abertura === 'OPD') f.primeirasMortes++;
    }
    if (d.situacao) f.situacao[d.situacao]++;
  }
  f.rounds = rounds.size;
  return f;
}

/** Algum operador escrito na planilha? Sem isso o filtro e a coluna não aparecem. */
export const temOperadores = (dados: Dados): boolean => dados.rounds.some((r) => r.operadores.some((o) => o && o !== '?'));

/** Os operadores que o time jogou, cada um no lado em que mais aparece, em ordem alfabética. */
export function operadoresJogados(dados: Dados): Record<'atk' | 'def', string[]> {
  const saldo = new Map<string, number>();
  for (const r of dados.rounds) {
    for (const o of r.operadores) {
      const sigla = o.toLowerCase();
      if (sigla && sigla !== '?') saldo.set(sigla, (saldo.get(sigla) ?? 0) + (r.lado === 'def' ? -1 : 1));
    }
  }
  const siglas = [...saldo.keys()].sort();
  return { atk: siglas.filter((s) => saldo.get(s)! >= 0), def: siglas.filter((s) => saldo.get(s)! < 0) };
}

// ---------------------------------------------------------------- os rounds de uma strat

/** Uma strat citada numa tela: a mesma em outro mapa, lado ou bomb é outra. */
export interface StratCitada {
  strat: string;
  mapa: string;
  lado: Lado | null;
  bomb: string;
}

/** Os filtros de Rounds que mostram só os rounds de uma strat. */
const filtrosDaStrat = (s: StratCitada): Record<string, string> => ({ mapa: s.mapa, lado: s.lado ?? '', bomb: s.bomb || SEM_BOMB, strat: s.strat });

/**
 * Rounds só com os da strat. O período, o tier e o adversário continuam; o que era de outra lista (resultado, scrim) sai.
 * `semTier`: a tela de onde se sai não filtra por tier, e o round tocado tem de estar na lista.
 */
export function enderecoDosRoundsDaStrat(busca: string, s: StratCitada, semTier = false): string {
  const p = new URLSearchParams(busca);
  if (semTier) p.delete('tiers');
  return enderecoCom(CAMINHOS.rounds, p.size ? `?${p.toString()}` : '', filtrosDaStrat(s));
}

/** A lista já é a dos rounds desta strat? */
export function jaSaoOsRoundsDaStrat(caminho: string, busca: string, s: StratCitada): boolean {
  const p = new URLSearchParams(busca);
  return semBarraNoFim(caminho) === CAMINHOS.rounds && Object.entries(filtrosDaStrat(s)).every(([nome, valor]) => (p.get(nome) ?? '').toLowerCase() === valor.toLowerCase());
}

// ---------------------------------------------------------------- o endereço de um round

/** De onde um round foi aberto, quando não foi da lista de rounds. */
export type DeOnde = 'duels' | 'strats';
const LISTAS: Readonly<Record<DeOnde, string>> = { duels: CAMINHOS.duelos, strats: CAMINHOS.strats };

export function deOndeVeio(busca: string): DeOnde | '' {
  const volta = new URLSearchParams(busca).get('volta');
  return volta === 'duels' || volta === 'strats' ? volta : '';
}

/** O endereço de um round aberto: os filtros da lista vão junto, para o "voltar" mostrar a mesma lista. */
export function enderecoDoRound(busca: string, r: Round, volta: DeOnde | '' = ''): string {
  const p = new URLSearchParams(busca);
  for (const nome of DO_ROUND) p.delete(nome);
  for (const [nome, valor] of Object.entries(parametrosDoRound(r))) if (valor) p.set(nome, valor);
  if (volta) p.set('volta', volta);
  return `${CAMINHOS.round}?${p.toString()}`;
}

/** A lista de onde o round foi aberto, com os mesmos filtros. */
export function enderecoDaLista(busca: string): string {
  const p = new URLSearchParams(busca);
  const de = deOndeVeio(busca);
  const caminho = de ? LISTAS[de] : CAMINHOS.rounds;
  for (const nome of DO_ROUND) p.delete(nome);
  const texto = p.toString();
  return texto ? `${caminho}?${texto}` : caminho;
}

/** Os nomes dos parâmetros de um round (não podem bater com os dos filtros). */
export const DO_ROUND = ['r', 'rd', 'rm', 'rn', 'rv', 'volta'] as const;

export function parametrosDoRound(r: Round): Record<string, string> {
  return { r: String(r.linha), rd: r.dia === null ? '' : diaISO(r.dia), rm: r.mapa, rn: r.numero === null ? '' : String(r.numero), rv: r.adversario };
}

/**
 * O round do endereço: procurado pelo dia, mapa, número e adversário (um link guardado continua valendo depois
 * que a planilha cresce); entre dois iguais, o da linha indicada.
 */
export function acharRound(dados: Dados, p: URLSearchParams): number | null {
  const linha = Number(p.get('r'));
  const dia = p.get('rd') ?? '';
  const mapa = (p.get('rm') ?? '').toLowerCase();
  const numero = p.get('rn') ?? '';
  const adversario = (p.get('rv') ?? '').toLowerCase();
  const candidatos: number[] = [];
  dados.rounds.forEach((r, i) => {
    const q = parametrosDoRound(r);
    if (q.rd === dia && q.rm!.toLowerCase() === mapa && q.rn === numero && q.rv!.toLowerCase() === adversario) candidatos.push(i);
  });
  return candidatos.find((i) => dados.rounds[i]!.linha === linha) ?? candidatos[0] ?? null;
}

/** O round antes e o depois no mesmo mapa jogado. */
export function vizinhos(dados: Dados, i: number): { anterior: number | null; proximo: number | null } {
  const jogo = jogosDeMapa(dados).find((j) => j.rounds.includes(i));
  if (!jogo) return { anterior: null, proximo: null };
  const k = jogo.rounds.indexOf(i);
  return { anterior: jogo.rounds[k - 1] ?? null, proximo: jogo.rounds[k + 1] ?? null };
}
