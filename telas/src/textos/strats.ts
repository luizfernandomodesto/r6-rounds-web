import type { Texto } from './tipos';

/** A aba Strats. */
export const strats = {
  titulo: { en: 'Strats', pt: 'Strats' },
  nStrats: { en: '{n} strats', pt: '{n} strats' },
  umaStrat: { en: '1 strat', pt: '1 strat' },
  buscar: { en: 'Strat, map or bombsite', pt: 'Strat, mapa ou bomb' },
  buscarNoMapa: { en: 'Strat or bombsite', pt: 'Strat ou bomb' },
  limparBusca: { en: 'Clear Search', pt: 'Limpar Busca' },

  // ataque e defesa nunca no mesmo quadro
  melhoresAtk: { en: 'Best Attack Strats', pt: 'Melhores Strats De Ataque' },
  melhoresDef: { en: 'Best Defense Strats', pt: 'Melhores Strats De Defesa' },
  pioresAtk: { en: 'Worst Attack Strats', pt: 'Piores Strats De Ataque' },
  pioresDef: { en: 'Worst Defense Strats', pt: 'Piores Strats De Defesa' },
  asDoAtk: { en: 'Attack Strats', pt: 'Strats De Ataque' },
  asDaDef: { en: 'Defense Strats', pt: 'Strats De Defesa' },
  feitasPeloMenos: { en: 'Played {n}+ Times', pt: 'Feitas {n}+ Vezes' },
  verTodas: { en: 'Show All {n}', pt: 'Ver Todas As {n}' },
  soAsPrimeiras: { en: 'Show Only {n}', pt: 'Ver Só {n}' },
  todas: { en: 'All Strats', pt: 'Todas As Strats' },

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
  semMelhores: { en: 'No Strats Above 50%', pt: 'Nenhuma Strat Acima De 50%' },
  semPiores: { en: 'No Strats Below 50%', pt: 'Nenhuma Strat Abaixo De 50%' },
  semExtremos: { en: 'Best and worst strats appear with {n}+ rounds of the same strat', pt: 'As melhores e as piores strats aparecem com {n}+ rounds da mesma strat' },
  semNome: { en: '{n} rounds without strat name', pt: '{n} rounds sem nome de strat' },
} satisfies Record<string, Texto>;
