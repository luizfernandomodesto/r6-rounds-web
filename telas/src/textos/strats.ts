import type { Texto } from './tipos';

/** A aba Strats. */
export const strats = {
  titulo: { en: 'Strats', pt: 'Strats' },
  nStrats: { en: '{n} strats', pt: '{n} strats' },
  umaStrat: { en: '1 strat', pt: '1 strat' },
  buscar: { en: 'Strat, map or bombsite', pt: 'Strat, mapa ou bomb' },
  limparBusca: { en: 'Clear search', pt: 'Limpar busca' },

  maisFeita: { en: 'Most played', pt: 'Mais feita' },
  melhor: { en: 'Best winrate', pt: 'Melhor winrate' },
  pior: { en: 'Worst winrate', pt: 'Pior winrate' },
  noMinimo: { en: '{n}+ times', pt: '{n}+ vezes' },
  vezesFeita: { en: 'times', pt: 'vezes' },
  deRounds: { en: '{w} of {n} rounds', pt: '{w} de {n} rounds' },

  strat: { en: 'Strat', pt: 'Strat' },
  mapa: { en: 'Map', pt: 'Mapa' },
  bomb: { en: 'Bombsite', pt: 'Bomb' },
  semBomb: { en: 'No bombsite', pt: 'Sem bomb' },
  lado: { en: 'Side', pt: 'Lado' },
  osDoisLados: { en: 'All', pt: 'Todos' },
  vezes: { en: 'Played', pt: 'Vezes' },
  ganhosEPerdidos: { en: 'W / L', pt: 'V / D' },
  winrate: { en: 'Winrate', pt: 'Winrate' },
  kd: { en: 'K/D', pt: 'K/D' },
  duelos: { en: 'OPK / OPD', pt: 'OPK / OPD' },

  vezesFiltro: { en: 'Times played', pt: 'Vezes feita' },
  qualquerVez: { en: 'Any times played', pt: 'Qualquer quantidade' },
  peloMenos: { en: 'Played {n}+', pt: '{n}+ vezes' },

  jogadores: { en: 'Players', pt: 'Jogadores' },
  rounds: { en: 'Rounds', pt: 'Rounds' },
  mostrarMais: { en: 'Show more', pt: 'Mostrar mais' },
  maisRounds: { en: 'All {n} rounds', pt: 'Todos os {n} rounds' },
  mostrando: { en: '{a} of {b}', pt: '{a} de {b}' },
  nada: { en: 'No strats found', pt: 'Nenhuma strat encontrada' },
  semNome: { en: '{n} rounds without strat name', pt: '{n} rounds sem nome de strat' },
} satisfies Record<string, Texto>;
