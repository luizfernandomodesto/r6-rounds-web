import type { Texto } from './tipos';

/** A tabela de operadores, nas telas de mapa e de jogador. */
export const operadores = {
  titulo: { en: 'Operators', pt: 'Operadores' },
  operador: { en: 'Operator', pt: 'Operador' },
  rounds: { en: 'Rounds', pt: 'Rounds' },
  winrate: { en: 'Winrate', pt: 'Winrate' },
  rating: { en: 'Rating', pt: 'Rating' },
  kd: { en: 'K/D', pt: 'K/D' },
  opk: { en: 'OPK', pt: 'OPK' },
  opd: { en: 'OPD', pt: 'OPD' },
  atk: { en: 'Attack', pt: 'Ataque' },
  def: { en: 'Defense', pt: 'Defesa' },
  semDados: { en: 'No operator data', pt: 'Sem dados de operador' },
  deRounds: { en: 'From {n} of {total} rounds with operators', pt: 'De {n} dos {total} rounds com operador' },
  todos: { en: 'All {n} Operators', pt: 'Os {n} Operadores' },
  menos: { en: 'Fewer Operators', pt: 'Menos Operadores' },
} satisfies Record<string, Texto>;
