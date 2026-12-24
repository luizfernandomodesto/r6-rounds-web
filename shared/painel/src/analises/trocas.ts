/**
 * Troca: uma morte nossa é "trocada" quando outro jogador nosso mata logo depois.
 *
 * Com a coluna "Opponent", a troca é certa: a kill tem que ser em quem matou o nosso. Sem ela, vale qualquer
 * kill nossa na janela, e o resultado é aproximado (`aproximada`). A janela de 10 segundos é definição do
 * site, não vem da planilha. No mesmo segundo, sem como saber a ordem, conta como troca.
 */
import type { LanceDoRound, LinhaDoTempo } from './linhaDoTempo.ts';

export const JANELA_DE_TROCA = 10;

export interface TrocasDoRound {
  /** Por morte nossa (posição em `dados.eventos`): trocada ou não; null = não dá para saber. */
  mortes: Map<number, boolean | null>;
  /** Kills nossas que trocaram a morte de um companheiro. */
  kills: Set<number>;
  aproximada: boolean;
}

/** Segundos entre a morte e a kill que vem depois; null = falta o relógio do plant para saber. */
function entre(morte: LanceDoRound, kill: LanceDoRound, plant: number | null, janela: number): number | null {
  if (morte.posPlant !== null) return kill.posPlant === null ? -1 : kill.posPlant - morte.posPlant;
  if (morte.relogio === null) return null;
  if (kill.posPlant === null) return kill.relogio === null ? null : morte.relogio - kill.relogio;
  if (plant !== null) return morte.relogio - plant + kill.posPlant;
  return kill.posPlant > janela ? janela + 1 : null;
}

export function trocasDoRound(linha: LinhaDoTempo, janela = JANELA_DE_TROCA): TrocasDoRound {
  const mortes = new Map<number, boolean | null>();
  const kills = new Set<number>();
  let aproximada = false;
  const nossasKills = linha.lances.filter((l) => l.tipo === 'kill');
  for (const morte of linha.lances) {
    if (morte.tipo !== 'morte') continue;
    if (!linha.ordem) {
      mortes.set(morte.evento, null);
      continue;
    }
    let semResposta = false;
    const perto = nossasKills.filter((kill) => {
      // o próprio morto não se vinga
      if (kill.grupo < morte.grupo || (kill.jogador !== null && kill.jogador === morte.jogador)) return false;
      const s = entre(morte, kill, linha.relogioDoPlant, janela);
      if (s === null) semResposta = true;
      return s !== null && s >= 0 && s <= janela;
    });
    const quem = morte.oponente?.toLowerCase();
    const certa = quem === undefined ? undefined : perto.find((k) => k.oponente?.toLowerCase() === quem);
    const talvez = certa ?? perto.find((k) => quem === undefined || k.oponente === null);
    if (talvez) {
      kills.add(talvez.evento);
      if (!certa) aproximada = true;
    }
    mortes.set(morte.evento, talvez ? true : semResposta ? null : false);
  }
  return { mortes, kills, aproximada };
}
