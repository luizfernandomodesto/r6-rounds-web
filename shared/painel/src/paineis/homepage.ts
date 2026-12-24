/** Aba Homepage: vitórias por mapa, por lado, primeiros duelos e os três gráficos. */
import { CATALOGO } from '../catalogo.ts';
import { escolhido, noPeriodo, pesoDaLinha } from '../filtros.ts';
import type { Dados, Dia, FiltroBase, MapaJogado, Opcoes } from '../tipos.ts';
import { parte, segundaDaSemana } from '../valores.ts';

export interface VitoriasDoLado {
  /** Rounds ganhos e perdidos naquele lado (saem dos placares ATK e DEF de cada mapa). */
  w: number;
  l: number;
  /** De 0 a 1. */
  winPct: number;
}

export interface Duelos {
  opk: number;
  opd: number;
}

export interface LinhaDaHomepage {
  mapa: string;
  /** Mapas jogados. */
  scrims: number;
  /** Parte dos mapas jogados do período, de 0 a 1. */
  scrimsPct: number;
  /** Rounds jogados: a soma dos placares. */
  rounds: number;
  wins: number;
  winPct: number;
  losses: number;
  lossPct: number;
  draws: number;
  drawPct: number;
  def: VitoriasDoLado;
  atk: VitoriasDoLado;
  duelos: { geral: Duelos; atk: Duelos; def: Duelos };
}

export interface Semana {
  /** A segunda-feira da semana. */
  dia: Dia;
  /** Mapas ganhos / mapas jogados (empate conta como jogado), de 0 a 1. */
  winPct: number;
  mapas: number;
}

export interface PainelHomepage {
  mapas: LinhaDaHomepage[];
  totais: { wins: number; losses: number; draws: number; total: number };
  lados: { defWin: number; defLoss: number; atkWin: number; atkLoss: number };
  semanas: Semana[];
  /** Mapas jogados no período que não estão na lista da Homepage e por isso não entram nas contas. */
  foraDaLista: { mapa: string; scrims: number }[];
}

export interface FiltroHomepage extends FiltroBase {
  /** Sem isto, os mapas da lista da Homepage. */
  mapas?: string[];
}

interface Soma {
  scrims: number;
  w: number;
  l: number;
  t: number;
  dw: number;
  dl: number;
  aw: number;
  al: number;
  atk: Duelos;
  def: Duelos;
}

export function painelHomepage(dados: Dados, filtro: FiltroHomepage = {}, opcoes: Opcoes = {}): PainelHomepage {
  const igual = opcoes.igualPlanilha ?? true;
  const catalogo = opcoes.catalogo ?? CATALOGO;
  const nomes = filtro.mapas ?? catalogo.filter((m) => m.naHomepage).map((m) => m.nome);
  const somas = new Map<string, Soma>();
  for (const n of nomes) {
    somas.set(n.toLowerCase(), {
      scrims: 0, w: 0, l: 0, t: 0, dw: 0, dl: 0, aw: 0, al: 0, atk: { opk: 0, opd: 0 }, def: { opk: 0, opd: 0 },
    });
  }
  // A Homepage compara o nome do adversário como está na célula.
  const peso = pesoDaLinha(filtro, igual);
  const fora = new Map<string, { mapa: string; scrims: number }>();
  const semanas = new Map<Dia, { w: number; n: number }>();

  for (const m of dados.mapas) {
    const p = peso(m);
    if (p === 0) continue;
    const s = somas.get(m.mapa.toLowerCase());
    if (!s) {
      if (m.mapa === '') continue;
      const f = fora.get(m.mapa) ?? { mapa: m.mapa, scrims: 0 };
      f.scrims++;
      fora.set(m.mapa, f);
      continue;
    }
    s.scrims += p;
    if (m.resultado === 'W') s.w += p;
    else if (m.resultado === 'L') s.l += p;
    else if (m.resultado === 'T') s.t += p;
    s.dw += p * (m.def?.nos ?? 0);
    s.dl += p * (m.def?.eles ?? 0);
    s.aw += p * (m.atk?.nos ?? 0);
    s.al += p * (m.atk?.eles ?? 0);
    if (p > 0 && m.resultado !== null && m.dia !== null) {
      const seg = segundaDaSemana(m.dia);
      const x = semanas.get(seg) ?? { w: 0, n: 0 };
      x.n++;
      if (m.resultado === 'W') x.w++;
      semanas.set(seg, x);
    }
  }

  for (const r of dados.rounds) {
    if (r.duelo === null || r.lado === null) continue;
    const s = somas.get(r.mapa.toLowerCase());
    if (!s) continue;
    const p = peso(r);
    if (p === 0) continue;
    if (r.duelo === 'OPK') s[r.lado].opk += p;
    else s[r.lado].opd += p;
  }

  const total = [...somas.values()].reduce((a, s) => a + s.scrims, 0);
  const linhas = nomes.map((mapa): LinhaDaHomepage => {
    const s = somas.get(mapa.toLowerCase()) as Soma;
    return {
      mapa,
      scrims: s.scrims,
      scrimsPct: parte(s.scrims, total),
      rounds: s.dw + s.dl + s.aw + s.al,
      wins: s.w,
      winPct: parte(s.w, s.scrims),
      losses: s.l,
      lossPct: parte(s.l, s.scrims),
      draws: s.t,
      drawPct: parte(s.t, s.scrims),
      def: { w: s.dw, l: s.dl, winPct: parte(s.dw, s.dw + s.dl) },
      atk: { w: s.aw, l: s.al, winPct: parte(s.aw, s.aw + s.al) },
      duelos: {
        geral: { opk: s.atk.opk + s.def.opk, opd: s.atk.opd + s.def.opd },
        atk: { ...s.atk },
        def: { ...s.def },
      },
    };
  });

  const soma = (f: (l: LinhaDaHomepage) => number): number => linhas.reduce((a, l) => a + f(l), 0);
  const wins = soma((l) => l.wins);
  const losses = soma((l) => l.losses);
  const draws = soma((l) => l.draws);
  const defWin = parte(soma((l) => l.def.w), soma((l) => l.def.w + l.def.l));
  const atkWin = parte(soma((l) => l.atk.w), soma((l) => l.atk.w + l.atk.l));
  return {
    mapas: linhas,
    totais: { wins, losses, draws, total: wins + losses + draws },
    // Com 0% de vitória a planilha também mostra 0% de derrota.
    lados: {
      defWin,
      defLoss: igual && defWin === 0 ? 0 : 1 - defWin,
      atkWin,
      atkLoss: igual && atkWin === 0 ? 0 : 1 - atkWin,
    },
    semanas: [...semanas].sort((a, b) => a[0] - b[0]).map(([dia, x]) => ({ dia, winPct: parte(x.w, x.n), mapas: x.n })),
    foraDaLista: [...fora.values()].sort((a, b) => b.scrims - a.scrims),
  };
}

export interface FiltroDeMapas extends FiltroBase {
  mapa?: string;
  resultado?: 'W' | 'L' | 'T';
}

/** A tabela de baixo da Homepage: os mapas jogados com placar e bans, na ordem da planilha (mais novo em cima). */
export function tabelaDeMapas(dados: Dados, filtro: FiltroDeMapas = {}): MapaJogado[] {
  const peso = pesoDaLinha(filtro);
  const mapa = escolhido(filtro.mapa);
  // Sem nenhum filtro de tier ou adversário, a tabela mostra tudo, até o mapa ainda sem tier.
  const livre = !filtro.porAdversario && !filtro.tiers;
  const dentro = noPeriodo(filtro);
  return dados.mapas.filter(
    (m) =>
      (livre ? dentro(m.dia) : peso(m) > 0) &&
      (mapa === null || m.mapa.toLowerCase() === mapa) &&
      (!filtro.resultado || m.resultado === filtro.resultado),
  );
}
