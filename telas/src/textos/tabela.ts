import type { Texto } from './tipos';

/** A tabela completa dos mapas (a "Map Winrate" da planilha). */
export const tabela = {
  verMapa: { en: 'Open {mapa}', pt: 'Abrir {mapa}' },
  titulo: { en: 'Map table', pt: 'Tabela de mapas' },
  grupoScrims: { en: 'Scrims', pt: 'Scrims' },
  grupoResultados: { en: 'Results', pt: 'Resultados' },
  grupoRounds: { en: 'Round winrate', pt: 'Winrate de rounds' },
  grupoDuelos: { en: 'First duels', pt: 'Primeiros duelos' },
  mapa: { en: 'Map', pt: 'Mapa' },
  totalScrims: { en: 'Total', pt: 'Total' },
  parte: { en: 'Share', pt: 'Parte' },
  rounds: { en: 'Rounds', pt: 'Rounds' },
  vitorias: { en: 'Wins', pt: 'Vitórias' },
  pctVitorias: { en: 'Win %', pt: '% vit.' },
  derrotas: { en: 'Losses', pt: 'Derrotas' },
  pctDerrotas: { en: 'Loss %', pt: '% der.' },
  empates: { en: 'Draws', pt: 'Empates' },
  pctEmpates: { en: 'Draw %', pt: '% emp.' },
  ataque: { en: 'Attack', pt: 'Ataque' },
  defesa: { en: 'Defense', pt: 'Defesa' },
  opk: { en: 'OPK', pt: 'OPK' },
  opd: { en: 'OPD', pt: 'OPD' },
  total: { en: 'Total', pt: 'Total' },
  ordenar: { en: 'Sort by', pt: 'Ordenar por' },
  melhorMapa: { en: 'Best map', pt: 'Melhor mapa' },
  piorMapa: { en: 'Worst map', pt: 'Pior mapa' },
} satisfies Record<string, Texto>;
