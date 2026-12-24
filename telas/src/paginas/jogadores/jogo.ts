/** A partida tocada no gráfico de desempenho: o mapa de duelos mostra só os dela. */
import type { Dia } from '../../../../shared/painel/src/index.ts';

export interface JogoEscolhido {
  dia: Dia | null;
  adversario: string;
  mapa: string;
}

export const doJogo = (x: JogoEscolhido, jogo: JogoEscolhido | null): boolean =>
  jogo === null || (x.dia === jogo.dia && x.adversario === jogo.adversario && x.mapa === jogo.mapa);
