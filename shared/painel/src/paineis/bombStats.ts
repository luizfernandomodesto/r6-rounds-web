/** Aba Bomb Stats: cada bomb de cada mapa, na defesa e no ataque. */
import { bombCurto, CATALOGO, mapasConhecidos } from '../catalogo.ts';
import { passa } from '../filtros.ts';
import type { Dados, FiltroBase, Lado, Opcoes } from '../tipos.ts';
import { parte } from '../valores.ts';
import { Contagem, type JogadorENumeros, type NumerosDoJogador } from './jogadores.ts';

export interface LinhaDeBomb {
  /** Nome completo, "(Bank) CEO". */
  bomb: string;
  /** Nome curto, "CEO". */
  nome: string;
  rounds: number;
  w: number;
  l: number;
  /** Como na planilha: vitórias / TODOS os rounds, até os que ainda estão sem W/L. */
  winPct: number;
  /** Vitórias / rounds que já têm W ou L. */
  winPctDecididos: number;
  /** Os rounds com kills ou mortes preenchidas: é por eles que KPR, SRV, KOST e Rating são divididos. */
  roundsComKills: number;
  /** Desses, os que têm o nome e a hora para saber todas as mortes trocadas (trocas.ts). */
  roundsComTrocas: number;
  jogadores: JogadorENumeros[];
  geral: NumerosDoJogador;
  /** Rounds que existem mas que a planilha não conta nesta linha (rótulo escrito diferente lá). */
  naoContados?: number;
}

export interface MapaNoBombStats {
  mapa: string;
  def: LinhaDeBomb[];
  atk: LinhaDeBomb[];
  resumo: {
    scrims: number;
    wins: number;
    losses: number;
    draws: number;
    /** Rounds das linhas acima (round sem bomb, ou com "?", não entra). */
    rounds: { total: number; atk: number; def: number };
  };
  /** Rounds do mapa que não caem em nenhuma linha: sem bomb, "?" ou bomb fora da lista. */
  semBomb: { atk: number; def: number };
}

export interface PainelBombStats {
  mapas: MapaNoBombStats[];
}

export function painelBombStats(dados: Dados, filtro: FiltroBase = {}, opcoes: Opcoes = {}): PainelBombStats {
  const igual = opcoes.igualPlanilha ?? true;
  const catalogo = mapasConhecidos(dados, opcoes.catalogo ?? CATALOGO);
  const contas = new Map<string, Contagem>();
  const semBomb = new Map<string, Record<Lado, number>>();
  const conhecidas = new Set(catalogo.flatMap((m) => m.bombs.map((b) => b.toLowerCase())));
  const ok = passa(filtro);
  for (const r of dados.rounds) {
    if (r.lado === null || !ok(r)) continue;
    const bomb = r.bomb.toLowerCase();
    if (!conhecidas.has(bomb)) {
      const k = r.mapa.toLowerCase();
      const s = semBomb.get(k) ?? { atk: 0, def: 0 };
      s[r.lado]++;
      semBomb.set(k, s);
      continue;
    }
    const chave = `${r.lado}|${bomb}`;
    let c = contas.get(chave);
    if (!c) contas.set(chave, (c = new Contagem(dados)));
    c.somar(r);
  }

  const okMapa = passa(filtro, igual);
  const porMapa = new Map<string, { scrims: number; W: number; L: number; T: number }>();
  for (const m of dados.mapas) {
    if (!okMapa(m)) continue;
    const k = m.mapa.toLowerCase();
    const s = porMapa.get(k) ?? { scrims: 0, W: 0, L: 0, T: 0 };
    s.scrims++;
    if (m.resultado) s[m.resultado]++;
    porMapa.set(k, s);
  }

  const vazia = new Contagem(dados);
  const linha = (lado: Lado, bomb: string, perdida: boolean): LinhaDeBomb => {
    const real = contas.get(`${lado}|${bomb.toLowerCase()}`) ?? vazia;
    const c = perdida ? vazia : real;
    return {
      bomb,
      nome: bombCurto(bomb),
      rounds: c.rounds,
      w: c.w,
      l: c.l,
      winPct: parte(c.w, c.rounds),
      winPctDecididos: parte(c.w, c.w + c.l),
      roundsComKills: c.comKills,
      roundsComTrocas: c.comTrocas,
      jogadores: c.jogadores(),
      geral: c.geral(),
      ...(perdida ? { naoContados: real.rounds } : {}),
    };
  };

  return {
    mapas: catalogo.map((m): MapaNoBombStats => {
      const perde = new Set((igual && m.bombsQueAPlanilhaPerde) || []);
      const bombs = m.ordemNoBombStats ?? m.bombs;
      const def = bombs.map((b) => linha('def', b, perde.has(b)));
      const atk = bombs.map((b) => linha('atk', b, perde.has(b)));
      const s = porMapa.get(m.nome.toLowerCase()) ?? { scrims: 0, W: 0, L: 0, T: 0 };
      const soma = (ls: LinhaDeBomb[]): number => ls.reduce((a, l) => a + l.rounds, 0);
      return {
        mapa: m.nome,
        def,
        atk,
        resumo: {
          scrims: s.scrims,
          wins: s.W,
          losses: s.L,
          draws: s.T,
          rounds: { total: soma(def) + soma(atk), atk: soma(atk), def: soma(def) },
        },
        semBomb: { ...(semBomb.get(m.nome.toLowerCase()) ?? { atk: 0, def: 0 }) },
      };
    }),
  };
}
