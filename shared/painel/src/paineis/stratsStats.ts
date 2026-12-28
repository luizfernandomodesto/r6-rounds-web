/** Aba Strats Stats: cada jogada de um mapa (e, se quiser, de um bomb), na defesa e no ataque. */
import { CATALOGO, mapasConhecidos } from '../catalogo.ts';
import { escolhido, passa } from '../filtros.ts';
import type { Dados, FiltroBase, Lado, Opcoes, Round } from '../tipos.ts';
import { parte } from '../valores.ts';
import { Contagem, type JogadorENumeros, type NumerosDoJogador } from './jogadores.ts';

export interface FiltroDeStrats extends FiltroBase {
  /** Obrigatório na planilha: sem mapa, as tabelas ficam vazias. */
  mapa?: string;
  /** Vazio ou "All" = todos os bombs do mapa. */
  bomb?: string;
}

export interface LinhaDeStrat {
  bomb: string;
  strat: string;
  /** Quantas vezes a jogada foi feita. */
  vezes: number;
  w: number;
  l: number;
  /** Como na planilha: vitórias / TODAS as vezes, até as que ainda estão sem W/L. */
  winPct: number;
  lossPct: number;
  /** Vitórias / vezes que já têm W ou L. */
  winPctDecididos: number;
  /** Os rounds com kills ou mortes preenchidas: é por eles que KPR, SRV, KOST e Rating são divididos. */
  roundsComKills: number;
  /** Desses, os que têm o nome e a hora para saber todas as mortes trocadas (trocas.ts). */
  roundsComTrocas: number;
  jogadores: JogadorENumeros[];
  geral: NumerosDoJogador;
}

export interface PainelStratsStats {
  def: LinhaDeStrat[];
  atk: LinhaDeStrat[];
  /** Rounds do filtro sem o nome da jogada (não entram). */
  semStrat: { atk: number; def: number };
}

/** A ordem alfabética da planilha: não olha maiúsculas. */
export const ORDEM = new Intl.Collator('en');

export function painelStratsStats(dados: Dados, filtro: FiltroDeStrats, opcoes: Opcoes = {}): PainelStratsStats {
  const mapa = escolhido(filtro.mapa);
  const bomb = escolhido(filtro.bomb);
  const ok = passa(filtro);
  interface Grupo {
    bomb: string;
    strat: string;
    conta: Contagem;
  }
  const grupos: Record<Lado, Map<string, Grupo>> = { atk: new Map(), def: new Map() };
  const semStrat = { atk: 0, def: 0 };
  for (const r of dados.rounds as readonly Round[]) {
    if (mapa === null || r.lado === null || r.mapa.toLowerCase() !== mapa) continue;
    if ((bomb !== null && r.bomb.toLowerCase() !== bomb) || !ok(r)) continue;
    if (r.strat === '') {
      semStrat[r.lado]++;
      continue;
    }
    const chave = `${r.bomb}|${r.strat}`.toLowerCase();
    let g = grupos[r.lado].get(chave);
    if (!g) grupos[r.lado].set(chave, (g = { bomb: r.bomb, strat: r.strat, conta: new Contagem(dados) }));
    g.conta.somar(r);
  }

  const ordem = new Map<string, number>();
  mapasConhecidos(dados, opcoes.catalogo ?? CATALOGO)
    .flatMap((m) => m.bombs)
    .forEach((b, i) => ordem.set(b.toLowerCase(), i));
  const lugar = (b: string): number => ordem.get(b.toLowerCase()) ?? 999;

  const linhas = (lado: Lado): LinhaDeStrat[] =>
    [...grupos[lado].values()]
      .sort((a, b) => lugar(a.bomb) - lugar(b.bomb) || b.conta.rounds - a.conta.rounds || ORDEM.compare(a.strat, b.strat))
      .map(({ bomb: b, strat, conta: c }) => ({
        bomb: b,
        strat,
        vezes: c.rounds,
        w: c.w,
        l: c.l,
        winPct: parte(c.w, c.rounds),
        lossPct: parte(c.l, c.rounds),
        winPctDecididos: parte(c.w, c.w + c.l),
        roundsComKills: c.comKills,
        roundsComTrocas: c.comTrocas,
        jogadores: c.jogadores(),
        geral: c.geral(),
      }));
  return { def: linhas('def'), atk: linhas('atk'), semStrat };
}
