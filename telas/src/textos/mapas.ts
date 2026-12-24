import type { Texto } from './tipos';

/** Textos da tela "Mapas". */
export const mapas = {
  titulo: { en: 'Maps', pt: 'Mapas' },
  mapa: { en: 'Map', pt: 'Mapa' },
  todosOsMapas: { en: 'Overview', pt: 'Visão Geral' },
  porTreino: { en: 'By Scrim', pt: 'Por Scrim' },
  semNoMapa: { en: 'No Scrims On This Map With These Filters', pt: 'Nenhum Scrim No Mapa Com Estes Filtros' },

  bombs: { en: 'Bombsites', pt: 'Bombs' },
  melhorAtk: { en: 'Best On Attack', pt: 'Melhor No Ataque' },
  piorAtk: { en: 'Worst On Attack', pt: 'Pior No Ataque' },
  melhorDef: { en: 'Best On Defense', pt: 'Melhor Na Defesa' },
  piorDef: { en: 'Worst On Defense', pt: 'Pior Na Defesa' },
  todosOsBombs: { en: 'All Bombsites', pt: 'Todos Os Bombs' },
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

  jogadoresNoMapa: { en: 'Players On This Map', pt: 'Jogadores No Mapa' },
  todosOsJogadores: { en: 'All Players', pt: 'Todos Os Jogadores' },
  killsEMortes: { en: '{k} kills, {m} deaths', pt: '{k} kills, {m} mortes' },
  menosDeRoundsComKills: { en: 'Under {n} rounds with kills', pt: 'Menos de {n} rounds com kills' },

  strats: { en: 'Strats', pt: 'Strats' },
  nStrats: { en: '{n} strats', pt: '{n} strats' },
  strat: { en: 'Strat', pt: 'Strat' },
  lado: { en: 'Side', pt: 'Lado' },
  vezes: { en: 'Played', pt: 'Vezes' },
  winrate: { en: 'Winrate', pt: 'Winrate' },
  todasAsStrats: { en: 'All {n} Strats', pt: 'As {n} Strats' },
  semStrats: { en: 'No strats', pt: 'Nenhuma strat' },
  semNomeDeStrat: { en: '{n} rounds without strat name', pt: '{n} rounds sem nome de strat' },

  bans: { en: 'Bans', pt: 'Bans' },
  nVezes: { en: '{op}, {n} of {total}', pt: '{op}, {n} de {total}' },
  todosOsBans: { en: 'Show All', pt: 'Ver Todos' },
  soOsPrimeiros: { en: 'Show Top {n}', pt: 'Ver Só O Top {n}' },
  semBans: { en: 'No bans', pt: 'Nenhum ban' },

  operadores: { en: 'Operators', pt: 'Operadores' },

  perdidos: { en: 'Recent Lost Rounds', pt: 'Rounds Perdidos Recentes' },
  roundN: { en: 'R{n}', pt: 'R{n}' },
  todosOsRounds: { en: 'All Rounds', pt: 'Todos Os Rounds' },
  semPerdidos: { en: 'No lost rounds', pt: 'Nenhum round perdido' },
  verRound: { en: 'Watch Round', pt: 'Ver Round' },
  semVideo: { en: 'No video link', pt: 'Sem link do vídeo' },
} satisfies Record<string, Texto>;
