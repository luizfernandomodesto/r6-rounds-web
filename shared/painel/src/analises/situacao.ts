/** Kills e mortes com mais, o mesmo número ou menos jogadores vivos que o outro time. */
import type { Dados } from '../tipos.ts';
import { linhaDoTempo } from './linhaDoTempo.ts';
import { Contador, eventosPorRound, roundsDaAnalise, temKills } from './selecao.ts';
import type { Cobertura, FiltroDeAnalise, KillsMortes, Situacao3 } from './tipos.ts';

export type PorSituacao = Record<Situacao3, KillsMortes>;

export interface PainelSituacao {
  cobertura: Cobertura;
  /** Kills e mortes de rounds usados que ficaram sem situação (mesmo segundo, sem ordem). */
  semSituacao: number;
  time: PorSituacao;
  jogadores: (PorSituacao & { jogador: string })[];
}

const zero = (): PorSituacao => ({
  vantagem: { kills: 0, mortes: 0 },
  igual: { kills: 0, mortes: 0 },
  desvantagem: { kills: 0, mortes: 0 },
});

export function painelSituacao(dados: Dados, filtro: FiltroDeAnalise = {}, porRound = eventosPorRound(dados)): PainelSituacao {
  const conta = new Contador();
  const time = zero();
  const jogadores = dados.jogadores.map((j) => ({ jogador: j.nome, ...zero() }));
  let semSituacao = 0;
  for (const i of roundsDaAnalise(dados, filtro)) {
    if (!temKills(dados.rounds[i]!)) continue;
    const linha = linhaDoTempo(dados, i, porRound[i] ?? []);
    const usado = linha.ordem && linha.contagem;
    conta.somar(usado, linha.motivos);
    if (!usado) continue;
    for (const l of linha.lances) {
      if (l.tipo === 'plant') continue;
      if (l.situacao === null) {
        semSituacao++;
        continue;
      }
      const campo = l.tipo === 'kill' ? 'kills' : 'mortes';
      time[l.situacao][campo]++;
      const j = l.jogador === null ? undefined : jogadores[l.jogador];
      if (j) j[l.situacao][campo]++;
    }
  }
  return { cobertura: conta.pronta(), semSituacao, time, jogadores };
}
