import type { FiltroBase } from '../../../shared/painel/src/index.ts';

/**
 * Os três filtros que todas as abas têm (adversário, tiers e datas). Ficam no endereço da página, então cada pessoa tem
 * os seus, o "voltar" funciona e um link mandado para outra pessoa abre com o mesmo recorte. Sem nada no endereço = tudo.
 *
 *   ?adv=1&nome=Capivaras&nome=Lobos&p=30        (p = os últimos 7 ou 30 dias, contados de hoje)
 *   ?de=2031-01-05&ate=2031-02-01                 (datas escolhidas à mão)
 *   ?fora=1                                       (os mapas de fora do pool competitivo também: ver pool.ts)
 */
export interface FiltrosComuns {
  /** A caixinha "Specify opponent". Ligada, o tier não conta, como na planilha. */
  porAdversario: boolean;
  /** Um ou mais; vazio = todos. */
  adversarios: readonly string[];
  tiers: readonly [boolean, boolean, boolean];
  /** "2031-01-05" ou "" (sem limite). */
  inicio: string;
  fim: string;
  /** "7" ou "30": os últimos N dias, contados de hoje (um link guardado continua valendo). Com isto, de/ate não contam. */
  periodo: Periodo;
  /** Mostra também os mapas de fora do pool competitivo. */
  foraDoPool: boolean;
}

export type Periodo = '' | '7' | '30';

export const SEM_FILTRO: FiltrosComuns = { porAdversario: false, adversarios: [], tiers: [true, true, true], inicio: '', fim: '', periodo: '', foraDoPool: false };

/** Os nomes no endereço. Os filtros próprios de uma página usam outros nomes e não passam de uma aba para a outra. */
export const NOMES_COMUNS = ['adv', 'nome', 'tiers', 'de', 'ate', 'p', 'fora'] as const;

/** Até quantos adversários um endereço aceita. */
const MAXIMO_DE_ADVERSARIOS = 60;

/** Sem repetir (maiúscula não conta), sem vazios. */
function nomesDoEndereco(nomes: readonly string[]): string[] {
  const vistos = new Map<string, string>();
  for (const n of nomes) {
    const nome = n.trim().slice(0, 100);
    if (nome && !vistos.has(nome.toLowerCase())) vistos.set(nome.toLowerCase(), nome);
  }
  return [...vistos.values()].slice(0, MAXIMO_DE_ADVERSARIOS);
}

const DIA = /^\d{4}-\d{2}-\d{2}$/;

/** O próprio dia, se ele existe; senão "". */
export function diaValido(texto: string | null): string {
  if (!texto || !DIA.test(texto)) return '';
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(texto) ? texto : '';
}

export function lerFiltros(busca: string): FiltrosComuns {
  const p = new URLSearchParams(busca);
  const tiers = p.get('tiers');
  const dias = p.get('p');
  const periodo: Periodo = dias === '7' || dias === '30' ? dias : '';
  return {
    porAdversario: p.get('adv') === '1',
    adversarios: nomesDoEndereco(p.getAll('nome')),
    tiers: tiers === null ? SEM_FILTRO.tiers : [tiers.includes('1'), tiers.includes('2'), tiers.includes('3')],
    inicio: periodo ? '' : diaValido(p.get('de')),
    fim: periodo ? '' : diaValido(p.get('ate')),
    periodo,
    foraDoPool: p.get('fora') === '1',
  };
}

/** Escreve os filtros comuns numa busca, sem mexer nos outros nomes que já estavam nela. O que é padrão não aparece. */
export function escreverFiltros(f: FiltrosComuns, busca = ''): string {
  const p = new URLSearchParams(busca);
  for (const nome of NOMES_COMUNS) p.delete(nome);
  if (f.porAdversario) p.set('adv', '1');
  for (const nome of f.adversarios) p.append('nome', nome);
  if (!f.tiers.every(Boolean)) p.set('tiers', f.tiers.map((ligado, i) => (ligado ? String(i + 1) : '')).join('') || '0');
  if (f.periodo) p.set('p', f.periodo);
  else {
    if (f.inicio) p.set('de', f.inicio);
    if (f.fim) p.set('ate', f.fim);
  }
  if (f.foraDoPool) p.set('fora', '1');
  const texto = p.toString();
  return texto ? `?${texto}` : '';
}

/** Só os filtros comuns de uma busca: é o que acompanha a pessoa quando ela troca de aba. */
export const soComuns = (busca: string): string => escreverFiltros(lerFiltros(busca));

/** Um endereço com os filtros comuns da busca atual e mais os nomes dados (o que for "" fica de fora). */
export function enderecoCom(caminho: string, busca: string, extras: Readonly<Record<string, string>> = {}): string {
  const p = new URLSearchParams(soComuns(busca));
  for (const [nome, valor] of Object.entries(extras)) if (valor) p.set(nome, valor);
  const texto = p.toString();
  return texto ? `${caminho}?${texto}` : caminho;
}

/** A mesma busca sem um dos nomes. */
export function semNome(busca: string, nome: string): string {
  const p = new URLSearchParams(busca);
  p.delete(nome);
  return p.toString();
}

export const temFiltro = (f: FiltrosComuns): boolean => escreverFiltros(f) !== '';

const dois = (n: number): string => String(n).padStart(2, '0');

/** O dia de N-1 dias antes de hoje (relógio de quem olha): o começo dos "últimos N dias", contando hoje. */
export function comecoDosUltimos(dias: number, hoje: Date): string {
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (dias - 1));
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

/** Do jeito que as contas pedem. */
export function paraAsContas(f: FiltrosComuns, hoje: Date = new Date()): FiltroBase {
  return {
    inicio: f.periodo ? comecoDosUltimos(Number(f.periodo), hoje) : f.inicio,
    fim: f.periodo ? '' : f.fim,
    porAdversario: f.porAdversario,
    adversarios: f.adversarios,
    tiers: { 1: f.tiers[0], 2: f.tiers[1], 3: f.tiers[2] },
  };
}

export type NumeroDoTier = 1 | 2 | 3;

/** Os tiers escolhidos; com os três ligados (o padrão), nenhum: nada foi escolhido. */
export const tiersMarcados = (tiers: FiltrosComuns['tiers']): NumeroDoTier[] =>
  tiers.every(Boolean) ? [] : ([1, 2, 3] as const).filter((n) => tiers[n - 1]);

/** Marca ou desmarca um tier. O primeiro marcado deixa só ele, o seguinte se junta; sem nenhum, volta para todos. */
export function alternarTier(tiers: FiltrosComuns['tiers'], n: NumeroDoTier): FiltrosComuns['tiers'] {
  const marcados = new Set(tiersMarcados(tiers));
  if (!marcados.delete(n)) marcados.add(n);
  return marcados.size ? [marcados.has(1), marcados.has(2), marcados.has(3)] : SEM_FILTRO.tiers;
}

/** Sem escolha de tier nem de adversário: as listas mostram tudo, até a linha que ainda está sem tier na planilha. */
export const semEscolhaDeTime = (f: FiltrosComuns): boolean => !f.porAdversario && f.tiers.every(Boolean);
