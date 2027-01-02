import type { Texto } from './tipos';

export const statsPage = {
  titulo: { en: 'Aggregated Stats', pt: 'Stats Agregados' },
  contagem: { en: '{n} teams', pt: '{n} times' },

  abaTimes: { en: 'Teams', pt: 'Times' },
  abaBombsites: { en: 'Bombsites', pt: 'Bombsites' },
  abaJogadores: { en: 'Players', pt: 'Jogadores' },
  abaOperadores: { en: 'Operators', pt: 'Operadores' },

  mapa: { en: 'Map', pt: 'Mapa' },
  todosOsMapas: { en: 'All Maps', pt: 'Todos Os Mapas' },
  evento: { en: 'Event', pt: 'Evento' },
  todosOsEventos: { en: 'All Events', pt: 'Todos Os Eventos' },
  time: { en: 'Team', pt: 'Time' },
  todosOsTimes: { en: 'All Teams', pt: 'Todos Os Times' },
  operador: { en: 'Operator', pt: 'Operador' },
  todosOsOperadores: { en: 'All Operators', pt: 'Todos Os Operadores' },
  lado: { en: 'Side', pt: 'Lado' },
  todosOsLados: { en: 'Both Sides', pt: 'Ambos Os Lados' },
  ataque: { en: 'Attack', pt: 'Ataque' },
  defesa: { en: 'Defense', pt: 'Defesa' },

  nomeDoTime: { en: 'Team', pt: 'Time' },
  partidas: { en: 'Maps', pt: 'Mapas' },
  rounds: { en: 'Rounds', pt: 'Rounds' },
  winrate: { en: 'Win%', pt: 'Win%' },
  atkWinrate: { en: 'ATK Win%', pt: 'ATK Win%' },
  defWinrate: { en: 'DEF Win%', pt: 'DEF Win%' },

  bombsite: { en: 'Bombsite', pt: 'Bombsite' },
  atkWins: { en: 'ATK Wins', pt: 'Vit. ATK' },
  defWins: { en: 'DEF Wins', pt: 'Vit. DEF' },

  jogador: { en: 'Player', pt: 'Jogador' },
  kills: { en: 'K', pt: 'K' },
  deaths: { en: 'D', pt: 'D' },
  kpr: { en: 'KPR', pt: 'KPR' },
  kost: { en: 'KOST%', pt: 'KOST%' },
  hs: { en: 'HS%', pt: 'HS%' },
  plants: { en: 'Plants', pt: 'Plants' },
  clutches: { en: 'Clutches', pt: 'Clutches' },

  nomeDoOperador: { en: 'Operator', pt: 'Operador' },
  picks: { en: 'Picks', pt: 'Picks' },
  bans: { en: 'Bans', pt: 'Bans' },
  presenca: { en: 'Presence', pt: 'Presença' },
  pickWinrate: { en: 'Pick Win%', pt: 'Pick Win%' },

  semStats: { en: 'No Stats Yet', pt: 'Nenhum Stat Ainda' },
  nenhumNoFiltro: { en: 'No results with these filters', pt: 'Nenhum resultado com estes filtros' },
  mostrarMais: { en: 'Show More', pt: 'Mostrar Mais' },
} satisfies Record<string, Texto>;
