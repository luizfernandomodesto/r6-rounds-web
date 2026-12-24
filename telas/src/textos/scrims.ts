import type { Texto } from './tipos';

/** A lista de todos os scrims, com placar, bans e o vídeo. */
export const scrims = {
  titulo: { en: 'All scrims', pt: 'Todos os scrims' },
  quantos: { en: '{n} scrims', pt: '{n} scrims' },
  bans: { en: 'Bans', pt: 'Bans' },
  noAtaque: { en: 'Attack half', pt: 'Metade no ataque' },
  naDefesa: { en: 'Defense half', pt: 'Metade na defesa' },
  time: { en: 'Team', pt: 'Time' },
  adversario: { en: 'Opponent', pt: 'Adversário' },
  semBans: { en: 'No bans in the sheet', pt: 'Sem bans na planilha' },
  video: { en: 'Video', pt: 'Vídeo' },
  abrirVideo: { en: 'Video of {mapa}, {dia}', pt: 'Vídeo de {mapa}, {dia}' },
  semVideo: { en: 'No video link', pt: 'Sem link do vídeo' },
  maisScrims: { en: 'Show more', pt: 'Ver mais' },
  mostrando: { en: '{a} of {b}', pt: '{a} de {b}' },
  semPlacar: { en: 'No score', pt: 'Sem placar' },
  semData: { en: 'No date', pt: 'Sem data' },
  semMapa: { en: 'No map name', pt: 'Sem nome do mapa' },
  detalhes: { en: 'Halves and bans', pt: 'Metades e bans' },
  abrirRounds: { en: 'Rounds of {mapa}, {dia}', pt: 'Rounds de {mapa}, {dia}' },
} satisfies Record<string, Texto>;
