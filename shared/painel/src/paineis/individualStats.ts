/** Aba Individual Stats: os números de cada jogador, no total e em cada mapa, dos dois lados e de cada um. */
import { CATALOGO, mapasConhecidos } from '../catalogo.ts';
import { passa } from '../filtros.ts';
import type { Dados, FiltroBase, Opcoes } from '../tipos.ts';
import { Contagem, type JogadorENumeros } from './jogadores.ts';

export type LinhaIndividual = JogadorENumeros;

export interface GrupoIndividual {
  /** Todos os rounds do filtro, até os que ainda não têm kills. */
  rounds: number;
  /** Os rounds com kills ou mortes preenchidas: é por eles que KPR, SRV, KOST e Rating são divididos. */
  roundsComKills: number;
  /** Desses, os que têm o nome e a hora para saber todas as mortes trocadas (trocas.ts). */
  roundsComTrocas: number;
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

export function painelIndividualStats(dados: Dados, filtro: FiltroBase = {}, opcoes: Opcoes = {}): PainelIndividualStats {
  const novo = () => ({ geral: new Contagem(dados), def: new Contagem(dados), atk: new Contagem(dados) });
  const total = novo();
  const catalogo = mapasConhecidos(dados, opcoes.catalogo ?? CATALOGO);
  const porMapa = new Map(catalogo.map((m) => [m.nome.toLowerCase(), novo()]));
  const ok = passa(filtro);
  for (const r of dados.rounds) {
    if (r.mapa === '' || r.situacao !== 'normal' || !ok(r)) continue;
    for (const g of [total, porMapa.get(r.mapa.toLowerCase())]) {
      if (!g) continue;
      g.geral.somar(r);
      if (r.lado !== null) g[r.lado].somar(r);
    }
  }
  const pronto = (c: Contagem): GrupoIndividual => ({ rounds: c.rounds, roundsComKills: c.comKills, roundsComTrocas: c.comTrocas, jogadores: c.jogadores() });
  const bloco = (mapa: string | null, g: ReturnType<typeof novo>): BlocoIndividual => ({
    mapa,
    geral: pronto(g.geral),
    def: pronto(g.def),
    atk: pronto(g.atk),
  });
  return {
    total: bloco(null, total),
    mapas: catalogo.map((m) => bloco(m.nome, porMapa.get(m.nome.toLowerCase()) ?? novo())),
  };
}
