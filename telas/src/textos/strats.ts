import type { Texto } from './tipos';

/** A aba Strats. */
export const strats = {
  titulo: { en: 'Strats', pt: 'Strats' },
  nStrats: { en: '{n} strats', pt: '{n} strats' },
  umaStrat: { en: '1 strat', pt: '1 strat' },
  buscar: { en: 'Strat, map or bombsite', pt: 'Strat, mapa ou bomb' },
  limparBusca: { en: 'Clear Search', pt: 'Limpar Busca' },

  maisFeita: { en: 'Most Played', pt: 'Mais Feita' },
  melhor: { en: 'Best Winrate', pt: 'Melhor Winrate' },
  pior: { en: 'Worst Winrate', pt: 'Pior Winrate' },
  noMinimo: { en: '{n}+ times', pt: '{n}+ vezes' },
  vezesFeita: { en: 'times', pt: 'vezes' },
  deRounds: { en: '{w} of {n} rounds', pt: '{w} de {n} rounds' },

  strat: { en: 'Strat', pt: 'Strat' },
  mapa: { en: 'Map', pt: 'Mapa' },
  bomb: { en: 'Bombsite', pt: 'Bomb' },
  semBomb: { en: 'No Bombsite', pt: 'Sem Bomb' },
  lado: { en: 'Side', pt: 'Lado' },
  osDoisLados: { en: 'All', pt: 'Todos' },
  vezes: { en: 'Played', pt: 'Vezes' },
  ganhosEPerdidos: { en: 'W / L', pt: 'V / D' },
  winrate: { en: 'Winrate', pt: 'Winrate' },
  kd: { en: 'K/D', pt: 'K/D' },
  duelos: { en: 'OPK / OPD', pt: 'OPK / OPD' },

  vezesFiltro: { en: 'Times Played', pt: 'Vezes Feita' },
  qualquerVez: { en: 'Any Times Played', pt: 'Qualquer Quantidade' },
  peloMenos: { en: 'Played {n}+', pt: '{n}+ Vezes' },

  jogadores: { en: 'Players', pt: 'Jogadores' },
  rounds: { en: 'Rounds', pt: 'Rounds' },
  mostrarMais: { en: 'Show More', pt: 'Mostrar Mais' },
  maisRounds: { en: 'All {n} Rounds', pt: 'Todos Os {n} Rounds' },
  mostrando: { en: '{a} of {b}', pt: '{a} de {b}' },
  nada: { en: 'No Strats Found', pt: 'Nenhuma Strat Encontrada' },
  semNome: { en: '{n} rounds without strat name', pt: '{n} rounds sem nome de strat' },
} satisfies Record<string, Texto>;
