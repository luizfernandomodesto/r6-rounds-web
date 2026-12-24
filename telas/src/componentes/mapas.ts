/** A miniatura de cada mapa: desenho próprio em telas/public/mapas. Mapa sem desenho usa o fundo liso. */
const COM_DESENHO = new Set(['bank', 'border', 'chalet', 'club', 'consulate', 'fortress', 'kafe', 'labs', 'lair', 'villa']);
const APELIDOS: Readonly<Record<string, string>> = { clubhouse: 'club', 'nighthaven labs': 'labs', 'kafe dostoyevsky': 'kafe', coastline: 'outro' };

export function arteDoMapa(mapa: string): string {
  const chave = mapa.trim().toLowerCase();
  const nome = APELIDOS[chave] ?? chave;
  return `/mapas/${COM_DESENHO.has(nome) ? nome : 'outro'}.svg`;
}
