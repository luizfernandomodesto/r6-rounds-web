/**
 * Os nomes que vêm da planilha: abas, blocos, filtros e colunas. Ficam em inglês nas duas línguas, de propósito, para
 * a pessoa achar no site o mesmo nome que vê na planilha. (Os textos do próprio site ficam em textos/.)
 */
export const MARCA = 'R6 Rounds';

export const ABAS = {
  homepage: 'Homepage',
  bombStats: 'Bomb Stats',
  stratsStats: 'Strats Stats',
  individualStats: 'Individual Stats',
  roundTracker: 'Round Tracker',
  roundData: 'Round Data',
  killTimings: 'Kill Timings',
} as const;

/** Os três filtros que todas as abas têm. */
export const FILTROS = {
  adversario: 'Opponent Filter',
  porAdversario: 'Specify opponent',
  nomeDoAdversario: 'Opp. name',
  todos: 'All',
  tiers: 'Opponent Tier Filter',
  tier: ['Tier 1', 'Tier 2', 'Tier 3'],
  datas: 'Filter by Date',
  inicio: 'Start date',
  fim: 'End date',
} as const;

export const HOMEPAGE = {
  mapWinrate: 'Map Winrate',
  sideWinrate: 'Side Winrate (%)',
  opens: 'Opens - General',
  winrateByMap: 'Winrate by Map',
  atkVsDef: 'ATK vs DEF by Map',
  winrateOverTime: 'Winrate Over Time (Weeks)',
  mapsPlayed: 'Maps played',
  colunas: {
    maps: 'Maps',
    totalScrims: 'Total scrims',
    scrimsPct: 'Scrims (%)',
    roundsPlayed: 'Rounds played',
    wins: 'Wins',
    winsPct: 'Wins (%)',
    losses: 'Losses',
    lossesPct: 'Losses (%)',
    draws: 'Draws',
    drawsPct: 'Draws (%)',
    defWins: 'DEF wins',
    defWinLoss: 'DEF win / loss',
    defLoss: 'DEF loss',
    defWinrate: 'DEF winrate (%)',
    atkWinLoss: 'ATK win / loss',
    atkWin: 'ATK win',
    atkWinrate: 'ATK winrate (%)',
    atkLoss: 'ATK loss',
    opkOpd: 'OPK / OPD',
    atkOpkOpd: 'ATK OPK / OPD',
    defOpkOpd: 'DEF OPK / OPD',
    day: 'Day',
    team: 'Team',
    tier: 'Tier',
    map: 'Map',
    atk: 'ATK',
    def: 'DEF',
    score: 'Score',
    ourBans: 'Our bans',
    enemyBans: 'Enemy bans',
    result: 'Result',
    wlt: 'W/L/T',
    vodLink: 'VOD link',
    weekOf: 'Week of',
    winrate: 'Winrate',
    scrims: 'Scrims',
  },
  legenda: { wins: 'Wins', draws: 'Draws', losses: 'Losses', atk: 'ATK', def: 'DEF', winrate: 'Winrate', scrims: 'Scrims' },
  dica: { wins: 'wins', draws: 'draws', losses: 'losses', scrims: 'scrims' },
} as const;
