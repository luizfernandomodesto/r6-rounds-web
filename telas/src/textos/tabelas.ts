import type { Texto } from './tipos';

/** As tabelas da Home, com os nomes da Homepage da planilha. */
export const tabelas = {
  ranking: { en: 'Map Ranking', pt: 'Ranking De Mapas' },
  sideWinrate: { en: 'Side Winrate', pt: 'Winrate Por Lado' },
  opens: { en: 'Opens (OPK / OPD)', pt: 'Opens (OPK / OPD)' },
  opensCurto: { en: 'Opens', pt: 'Opens' },
  noTempo: { en: 'Winrate Over Time', pt: 'Winrate No Tempo' },
  dicaDoTempo: { en: '{quando}: {pct} ({w} of {n} maps)', pt: '{quando}: {pct} ({w} de {n} mapas)' },
  mapa: { en: 'Map', pt: 'Mapa' },
  scrims: { en: 'Scrims', pt: 'Scrims' },
  pctScrims: { en: 'Scrims %', pt: '% Scrims' },
  rounds: { en: 'Rounds', pt: 'Rounds' },
  vitorias: { en: 'Wins', pt: 'Vit.' },
  pctVitorias: { en: 'Win %', pt: '% Vit.' },
  derrotas: { en: 'Losses', pt: 'Der.' },
  pctDerrotas: { en: 'Loss %', pt: '% Der.' },
  empates: { en: 'Draws', pt: 'Emp.' },
  pctEmpates: { en: 'Draw %', pt: '% Emp.' },
  resultado: { en: 'W / D / L', pt: 'V / E / D' },
  ganhosEPerdidos: { en: 'Won / Lost', pt: 'Vit. / Der.' },
  geral: { en: 'Overall', pt: 'Geral' },
  ataque: { en: 'Attack', pt: 'Ataque' },
  defesa: { en: 'Defense', pt: 'Defesa' },
  total: { en: 'Total', pt: 'Total' },
  todasAsColunas: { en: 'All Columns', pt: 'Todas As Colunas' },
  menosColunas: { en: 'Fewer Columns', pt: 'Menos Colunas' },
} satisfies Record<string, Texto>;
