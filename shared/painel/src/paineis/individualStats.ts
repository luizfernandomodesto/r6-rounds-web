/** Aba Individual Stats: os números de cada jogador, no total e em cada mapa, dos dois lados e de cada um. */
import { CATALOGO, mapasConhecidos } from '../catalogo.ts';
import { passa } from '../filtros.ts';
import type { Dados, FiltroBase, Opcoes, Round } from '../tipos.ts';
import { kd, parte } from '../valores.ts';

export interface LinhaIndividual {
  jogador: string;
  kills: number;
  mortes: number;
  kd: number;
  /** Kills por round com kills preenchidas. */
  kpr: number;
  /** Parte dos rounds em que saiu vivo, de 0 a 1. */
  srv: number;
  /** Estimativa da planilha: sobrevivência + KPR x 0,4 (x 0,3 se o KPR for 1 ou mais), no máximo 1. Não é o KOST do jogo. */
  kost: number;
  opk: number;
  opd: number;
  /** Dos primeiros duelos que ganhou, quantos viraram round ganho. */
  opkConversao: number;
  umContraX: number;
  /** No geral, plants + desativações; na defesa, desativações; no ataque, plants. */
  objetivos: number;
}

export interface GrupoIndividual {
  /** Todos os rounds do filtro, até os que ainda não têm kills. */
  rounds: number;
  /** Os rounds com kills ou mortes preenchidas: é por eles que KPR, SRV e KOST são divididos. */
  roundsComKills: number;
  jogadores: LinhaIndividual[];
}

export interface BlocoIndividual {
  /** null = todos os mapas ("OVERALL"). */
  mapa: string | null;
  geral: GrupoIndividual;
  def: GrupoIndividual;
  atk: GrupoIndividual;
}

export interface PainelIndividualStats {
  total: BlocoIndividual;
  mapas: BlocoIndividual[];
}

interface Soma {
  k: number;
  d: number;
  opk: number;
  opd: number;
  opkGanho: number;
  x: number;
  o: number;
}

class Grupo {
  private rounds = 0;
  private comKills = 0;
  private readonly somas: Soma[];

  constructor(quantos: number) {
    this.somas = Array.from({ length: quantos }, () => ({ k: 0, d: 0, opk: 0, opd: 0, opkGanho: 0, x: 0, o: 0 }));
  }

  somar(r: Round, preenchido: boolean): void {
    this.rounds++;
    if (preenchido) this.comKills++;
    this.somas.forEach((s, n) => {
      const k = r.kills[n];
      if (typeof k === 'number') s.k += k;
      s.d += r.mortes[n] ?? 0;
      s.o += r.objetivos[n] ?? 0;
      s.x += r.umContraX[n] ?? 0;
      if (r.duelista !== n) return;
      if (r.duelo === 'OPK') {
        s.opk++;
        if (r.resultado === 'W') s.opkGanho++;
      } else if (r.duelo === 'OPD') s.opd++;
    });
  }

  pronto(dados: Dados): GrupoIndividual {
    const t = this.comKills;
    return {
      rounds: this.rounds,
      roundsComKills: t,
      jogadores: this.somas.map((s, n) => {
        const kpr = parte(s.k, t);
        const srv = parte(t - s.d, t);
        return {
          jogador: dados.jogadores[n]?.nome ?? '',
          kills: s.k,
          mortes: s.d,
          kd: kd(s.k, s.d),
          kpr,
          srv,
          kost: t === 0 ? 0 : Math.min(1, srv + (kpr * (kpr < 1 ? 4 : 3)) / 10),
          opk: s.opk,
          opd: s.opd,
          opkConversao: parte(s.opkGanho, s.opk),
          umContraX: s.x,
          objetivos: s.o,
        };
      }),
    };
  }
}

export function painelIndividualStats(dados: Dados, filtro: FiltroBase = {}, opcoes: Opcoes = {}): PainelIndividualStats {
  const n = dados.jogadores.length;
  const novo = (): { geral: Grupo; def: Grupo; atk: Grupo } => ({ geral: new Grupo(n), def: new Grupo(n), atk: new Grupo(n) });
  const total = novo();
  const catalogo = mapasConhecidos(dados, opcoes.catalogo ?? CATALOGO);
  const porMapa = new Map(catalogo.map((m) => [m.nome.toLowerCase(), novo()]));
  const ok = passa(filtro);
  for (const r of dados.rounds) {
    if (r.mapa === '' || r.situacao !== 'normal' || !ok(r)) continue;
    // "Jogado" = alguma célula de kills escrita (até "?") ou alguém morto.
    const preenchido = r.kills.some((k) => k !== null) || r.mortes.some((d) => d === 1);
    for (const g of [total, porMapa.get(r.mapa.toLowerCase())]) {
      if (!g) continue;
      g.geral.somar(r, preenchido);
      if (r.lado !== null) g[r.lado].somar(r, preenchido);
    }
  }
  const bloco = (mapa: string | null, g: ReturnType<typeof novo>): BlocoIndividual => ({
    mapa,
    geral: g.geral.pronto(dados),
    def: g.def.pronto(dados),
    atk: g.atk.pronto(dados),
  });
  return {
    total: bloco(null, total),
    mapas: catalogo.map((m) => bloco(m.nome, porMapa.get(m.nome.toLowerCase()) ?? novo())),
  };
}
