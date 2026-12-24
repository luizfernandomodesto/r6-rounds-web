/** Aba Round Tracker: a lista de rounds com o link do vídeo de cada um. */
import { escolhido, passa } from '../filtros.ts';
import type { Dados, Dia, FiltroBase, Lado, Round, Situacao } from '../tipos.ts';
import { limpo } from '../valores.ts';
import { ORDEM } from './stratsStats.ts';

/** Esta aba não tem filtro de tier. */
export interface FiltroDeRounds extends Omit<FiltroBase, 'tiers'> {
  mapa?: string;
  lado?: Lado | '';
  bomb?: string;
  strat?: string;
}

export interface LinhaDoTracker {
  linha: number;
  dia: Dia | null;
  adversario: string;
  numero: number | null;
  mapa: string;
  /** "Not in the VOD" e "Not Played" vêm marcados aqui. */
  situacao: Situacao;
  lado: Lado | null;
  /** Como está na planilha; pode ser "?" ou "Not Played". */
  bomb: string;
  strat: string;
  /** "W", "L", vazio ou "NOT PLAYED". */
  wl: string;
  url: string;
}

export interface PainelRoundTracker {
  rounds: LinhaDoTracker[];
}

function filtrar(dados: Dados, f: FiltroDeRounds): Round[] {
  const ok = passa(soPorAdversario(f));
  const mapa = escolhido(f.mapa);
  const bomb = escolhido(f.bomb);
  const strat = escolhido(limpo(f.strat ?? ''));
  return dados.rounds.filter(
    (r) =>
      r.adversario !== '' &&
      r.bomb !== '' &&
      (mapa === null || r.mapa.toLowerCase() === mapa) &&
      (!f.lado || r.lado === f.lado) &&
      (bomb === null || r.bomb.toLowerCase() === bomb) &&
      (strat === null || r.strat.toLowerCase() === strat) &&
      ok(r),
  );
}

/** O tier não conta no Round Tracker: "por adversário, sem nome" é o filtro que deixa passar todos. "All" = todos. */
function soPorAdversario(f: FiltroDeRounds): FiltroDeRounds {
  const nomes = f.porAdversario ? [f.adversario, ...(f.adversarios ?? [])].flatMap((n) => escolhido(n) ?? []) : [];
  return { ...f, porAdversario: true, adversario: '', adversarios: nomes };
}

/** Do dia mais novo para o mais antigo; dentro do dia, na ordem da planilha. */
export function painelRoundTracker(dados: Dados, filtro: FiltroDeRounds = {}): PainelRoundTracker {
  const rounds = filtrar(dados, filtro)
    .sort((a, b) => (b.dia ?? 0) - (a.dia ?? 0) || a.linha - b.linha)
    .map((r) => ({
      linha: r.linha,
      dia: r.dia,
      adversario: r.adversario,
      numero: r.numero,
      mapa: r.mapa,
      situacao: r.situacao,
      lado: r.lado,
      bomb: r.bomb,
      strat: r.strat,
      wl: r.wl,
      url: r.url,
    }));
  return { rounds };
}

/** As jogadas que existem com os filtros escolhidos (menos o da própria jogada), em ordem alfabética. */
export function stratsDisponiveis(dados: Dados, filtro: FiltroDeRounds = {}): string[] {
  const vistas = new Map<string, string>();
  const f = { ...filtro, strat: '' };
  // Aqui a planilha não pede o bomb preenchido.
  const ok = passa(soPorAdversario(f));
  const mapa = escolhido(f.mapa);
  const bomb = escolhido(f.bomb);
  for (const r of dados.rounds) {
    if (r.strat === '' || r.adversario === '' || !ok(r)) continue;
    if ((mapa !== null && r.mapa.toLowerCase() !== mapa) || (f.lado && r.lado !== f.lado)) continue;
    if (bomb !== null && r.bomb.toLowerCase() !== bomb) continue;
    const k = r.strat.toLowerCase();
    if (!vistas.has(k)) vistas.set(k, r.strat);
  }
  return [...vistas.values()].sort(ORDEM.compare);
}
