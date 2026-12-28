/** Tipos comuns das análises. Tudo vira JSON sem perder nada, como no resto do motor. */
import type { Evento, FiltroBase, Lado } from '../tipos.ts';

/** O filtro das análises: o dos painéis, mais mapa, lado e bomb. */
export interface FiltroDeAnalise extends FiltroBase {
  /** "" ou "All" = todos. */
  mapa?: string;
  lado?: Lado | '';
  bomb?: string;
}

/** Jogadores vivos dos dois lados logo antes de uma kill ou morte: mais, igual ou menos que o outro time. */
export type Situacao3 = 'vantagem' | 'igual' | 'desvantagem';

/** Cada lado começa o round com 5. */
export const POR_TIME = 5;

/** Uma linha da Kill Timings com o nome do adversário (coluna "Opponent", quando a aba tiver). `oponenteNaoLido`: a célula tem "?". */
export type EventoComOponente = Evento & { oponente?: string; oponenteNaoLido?: true };

/** Por que um round ficou de fora de uma conta. */
export type MotivoDeDuvida =
  /** O round não tem kills nem mortes preenchidas. */
  | 'sem-kills'
  /** A aba dos rounds tem kills ou mortes, mas a Kill Timings não tem nenhuma linha do round. */
  | 'sem-eventos'
  /** Alguma célula de kills é "?". */
  | 'kills-desconhecidas'
  /** As linhas da Kill Timings não batem com as colunas Kills e Died. */
  | 'contagem-nao-bate'
  /** Mais de 5 kills ou mortes no round. */
  | 'mais-de-cinco'
  /** O resultado não fecha com as kills e mortes (fogo amigo, queda, saída de jogador ou leitura errada). */
  | 'conta-nao-fecha'
  /** Alguma kill ou morte sem relógio nem tempo depois do plant. */
  | 'hora-faltando'
  /** Uma hora de antes do plant é menor que a do plant. */
  | 'hora-fora-de-ordem';

/** De quantos rounds uma conta saiu, e por que os outros ficaram de fora. */
export interface Cobertura {
  /** Rounds do filtro com kills ou mortes preenchidas. */
  rounds: number;
  /** Os que entraram na conta. */
  usados: number;
  /** Um round pode ter mais de um motivo. */
  motivos: Partial<Record<MotivoDeDuvida, number>>;
}

export interface GanhosEPerdas {
  w: number;
  l: number;
}

export interface KillsMortes {
  kills: number;
  mortes: number;
}
