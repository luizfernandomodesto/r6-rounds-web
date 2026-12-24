import type { Texto } from './tipos';

/** Textos da tela "Mapas". */
export const mapas = {
  titulo: { en: 'Maps', pt: 'Mapas' },
  mapa: { en: 'Map', pt: 'Mapa' },
  todosOsMapas: { en: 'All maps', pt: 'Todos os mapas' },
  porTreino: { en: 'By scrim', pt: 'Por scrim' },
  semNoMapa: { en: 'No scrims on this map with these filters', pt: 'Nenhum scrim no mapa com estes filtros' },

  bombs: { en: 'Bombsites', pt: 'Bombs' },
  melhorBomb: { en: 'Best bombsite', pt: 'Melhor bomb' },
  piorBomb: { en: 'Worst bombsite', pt: 'Pior bomb' },
  todosOsBombs: { en: 'All bombsites', pt: 'Todos os bombs' },
  bomb: { en: 'Bombsite', pt: 'Bomb' },
  rounds: { en: '{n} rounds', pt: '{n} rounds' },
  poucosNoBomb: { en: 'No bombsite with {n} rounds or more', pt: 'Nenhum bomb com {n} rounds ou mais' },
  semBombs: { en: 'No bombsite data', pt: 'Sem dados de bomb' },
  foraDaPlanilha: { en: '{n} rounds not counted in the sheet', pt: '{n} rounds fora das contas da planilha' },
  semBomb: { en: '{n} rounds without bombsite', pt: '{n} rounds sem bomb' },
  porRound: { en: '{n} rounds: {w} won, {l} lost', pt: '{n} rounds: {w} ganhos, {l} perdidos' },

  jogador: { en: 'Player', pt: 'Jogador' },
  kills: { en: 'Kills', pt: 'Kills' },
  mortes: { en: 'Deaths', pt: 'Mortes' },
  kd: { en: 'K/D', pt: 'K/D' },
  opk: { en: 'OPK', pt: 'OPK' },
  opd: { en: 'OPD', pt: 'OPD' },
  objetivo: { en: 'Obj', pt: 'Obj' },
  time: { en: 'Team', pt: 'Time' },

  jogadoresNoMapa: { en: 'Players on this map', pt: 'Jogadores no mapa' },
  todosOsJogadores: { en: 'All players', pt: 'Todos os jogadores' },
  killsEMortes: { en: '{k} kills, {m} deaths', pt: '{k} kills, {m} mortes' },
  menosDeRoundsComKills: { en: 'Under {n} rounds with kills', pt: 'Menos de {n} rounds com kills' },

  strats: { en: 'Strats', pt: 'Strats' },
  nStrats: { en: '{n} strats', pt: '{n} strats' },
  strat: { en: 'Strat', pt: 'Strat' },
  lado: { en: 'Side', pt: 'Lado' },
  vezes: { en: 'Played', pt: 'Vezes' },
  winrate: { en: 'Winrate', pt: 'Winrate' },
  todasAsStrats: { en: 'All {n} strats', pt: 'As {n} strats' },
  menosStrats: { en: 'Fewer strats', pt: 'Menos strats' },
  semStrats: { en: 'No strat names in the sheet', pt: 'Sem nomes de strat na planilha' },
  semNomeDeStrat: { en: '{n} rounds without strat name', pt: '{n} rounds sem nome de strat' },

  bans: { en: 'Bans', pt: 'Bans' },
  metadeAtaque: { en: 'Attack half', pt: 'Metade no ataque' },
  metadeDefesa: { en: 'Defense half', pt: 'Metade na defesa' },
  banidosPeloTime: { en: 'Team', pt: 'Time' },
  banidosPeloAdversario: { en: 'Opponent', pt: 'Adversário' },
  nVezes: { en: '{op}, {n} of {total}', pt: '{op}, {n} de {total}' },
  semBans: { en: 'No bans in the sheet', pt: 'Sem bans na planilha' },

  operadores: { en: 'Operators', pt: 'Operadores' },

  perdidos: { en: 'Recent lost rounds', pt: 'Rounds perdidos recentes' },
  roundN: { en: 'R{n}', pt: 'R{n}' },
  todosOsRounds: { en: 'All rounds', pt: 'Todos os rounds' },
  semPerdidos: { en: 'No lost rounds', pt: 'Nenhum round perdido' },
  verRound: { en: 'Watch round', pt: 'Ver round' },
  semVideo: { en: 'No video link', pt: 'Sem link do vídeo' },
} satisfies Record<string, Texto>;
