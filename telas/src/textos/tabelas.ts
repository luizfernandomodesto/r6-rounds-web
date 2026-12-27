import type { Texto } from './tipos';

/** Os nomes das colunas e do gráfico que as listas de Maps, de Strats e a Home usam. */
export const tabelas = {
  sideWinrate: { en: 'Side Winrate', pt: 'Winrate Por Lado' },
  opens: { en: 'Opens (OPK / OPD)', pt: 'Opens (OPK / OPD)' },
  noTempo: { en: 'Winrate Over Time', pt: 'Winrate No Tempo' },
  dicaDoTempo: { en: '{quando}: {pct} ({w} of {n} maps)', pt: '{quando}: {pct} ({w} de {n} mapas)' },
  scrims: { en: 'Scrims', pt: 'Scrims' },
  vitorias: { en: 'Wins', pt: 'Vit.' },
  derrotas: { en: 'Losses', pt: 'Der.' },
} satisfies Record<string, Texto>;
