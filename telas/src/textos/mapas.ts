import type { Texto } from './tipos';

/** Textos da tela "Mapas". */
export const mapas = {
  titulo: { en: 'Maps', pt: 'Mapas' },
  semNoMapa: { en: 'No Scrims On This Map With These Filters', pt: 'Nenhum Scrim No Mapa Com Estes Filtros' },

  bombs: { en: 'Bombsites', pt: 'Bombs' },
  melhorAtk: { en: 'Best On Attack', pt: 'Melhor No Ataque' },
  piorAtk: { en: 'Worst On Attack', pt: 'Pior No Ataque' },
  melhorDef: { en: 'Best On Defense', pt: 'Melhor Na Defesa' },
  piorDef: { en: 'Worst On Defense', pt: 'Pior Na Defesa' },
  todosOsBombs: { en: 'All Bombsites', pt: 'Todos Os Bombs' },
  osNBombs: { en: 'All {n} Bombsites', pt: 'Os {n} Bombs' },
  menosBombs: { en: 'Fewer Bombsites', pt: 'Menos Bombs' },
  bomb: { en: 'Bombsite', pt: 'Bomb' },
  maisRounds: { en: 'Most rounds first', pt: 'Mais rounds primeiro' },
  menosRounds: { en: 'Fewest rounds first', pt: 'Menos rounds primeiro' },
  winrateAtaque: { en: 'Attack Winrate', pt: 'Winrate Ataque' },
  winrateDefesa: { en: 'Defense Winrate', pt: 'Winrate Defesa' },
  winrateGeral: { en: 'Overall Winrate', pt: 'Winrate Geral' },
  maisScrims: { en: 'Most scrims first', pt: 'Mais scrims primeiro' },
  menosScrims: { en: 'Fewest scrims first', pt: 'Menos scrims primeiro' },
  maiorPrimeiro: { en: 'Highest winrate first', pt: 'Maior winrate primeiro' },
  menorPrimeiro: { en: 'Lowest winrate first', pt: 'Menor winrate primeiro' },
  resultadoDoRound: { en: '{resultado}, Round {n}', pt: '{resultado}, Round {n}' },
  stratDoRound: { en: 'Strat: {strat}', pt: 'Strat: {strat}' },
  poucosNoBomb: { en: 'No bombsite with {n} rounds won or lost on the same side', pt: 'Nenhum bomb com {n} rounds ganhos ou perdidos no mesmo lado' },
  semBombs: { en: 'No bombsite data', pt: 'Sem dados de bomb' },
  foraDaPlanilha: { en: '{n} rounds not counted in the sheet', pt: '{n} rounds fora das contas da planilha' },
  semBomb: { en: '{n} rounds without bombsite', pt: '{n} rounds sem bomb' },
  porRound: { en: '{n} rounds: {w} won, {l} lost', pt: '{n} rounds: {w} ganhos, {l} perdidos' },

  kd: { en: 'K/D', pt: 'K/D' },
  opk: { en: 'OPK', pt: 'OPK' },
  opd: { en: 'OPD', pt: 'OPD' },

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
