import type { Texto } from './tipos';

/** A tabela de operadores, nas telas de mapa e de jogador. */
export const operadores = {
  titulo: { en: 'Operators', pt: 'Operadores' },
  operador: { en: 'Operator', pt: 'Operador' },
  rounds: { en: 'Rounds', pt: 'Rounds' },
  winrate: { en: 'Winrate', pt: 'Winrate' },
  kd: { en: 'K/D', pt: 'K/D' },
  opk: { en: 'OPK', pt: 'OPK' },
  opd: { en: 'OPD', pt: 'OPD' },
  atk: { en: 'Attack', pt: 'Ataque' },
  def: { en: 'Defense', pt: 'Defesa' },
  semDados: { en: 'No operator data', pt: 'Sem dados de operador' },
  deRounds: { en: 'From {n} of {total} rounds with operators', pt: 'De {n} dos {total} rounds com operador' },
  todos: { en: 'All {n} operators', pt: 'Os {n} operadores' },
  menos: { en: 'Fewer operators', pt: 'Menos operadores' },
} satisfies Record<string, Texto>;
