import type { Texto } from './tipos';

/** As tabelas da Home, com os nomes da Homepage da planilha. */
export const tabelas = {
  mapWinrate: { en: 'Map winrate', pt: 'Winrate por mapa' },
  sideWinrate: { en: 'Side winrate', pt: 'Winrate por lado' },
  opens: { en: 'Opens (OPK / OPD)', pt: 'Opens (OPK / OPD)' },
  noTempo: { en: 'Winrate over time', pt: 'Winrate no tempo' },
  dicaDaSemana: { en: 'Week of {dia}: {pct} ({w} of {n} maps)', pt: 'Semana de {dia}: {pct} ({w} de {n} mapas)' },
  mapa: { en: 'Map', pt: 'Mapa' },
  scrims: { en: 'Scrims', pt: 'Scrims' },
  pctScrims: { en: 'Scrims %', pt: '% scrims' },
  rounds: { en: 'Rounds', pt: 'Rounds' },
  vitorias: { en: 'Wins', pt: 'Vitórias' },
  pctVitorias: { en: 'Win %', pt: '% vit.' },
  derrotas: { en: 'Losses', pt: 'Derrotas' },
  pctDerrotas: { en: 'Loss %', pt: '% der.' },
  empates: { en: 'Draws', pt: 'Empates' },
  pctEmpates: { en: 'Draw %', pt: '% emp.' },
  resultado: { en: 'W / D / L', pt: 'V / E / D' },
  geral: { en: 'Overall', pt: 'Geral' },
  ataque: { en: 'Attack', pt: 'Ataque' },
  defesa: { en: 'Defense', pt: 'Defesa' },
  total: { en: 'Total', pt: 'Total' },
  resumoMapa: { en: 'Best: {nome}, {pct}', pt: 'Melhor: {nome}, {pct}' },
  resumoLado: { en: 'Attack {atk}, defense {def}', pt: 'Ataque {atk}, defesa {def}' },
} satisfies Record<string, Texto>;
