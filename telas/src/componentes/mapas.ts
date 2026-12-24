/** A foto de cada mapa do jogo, em telas/public/mapas: a grande (nome.webp) e a pequena (nome-p.webp). Sem foto = fundo liso. */
const COM_FOTO = new Set(['bank', 'border', 'chalet', 'club', 'consulate', 'fortress', 'kafe', 'labs', 'lair', 'villa']);
const APELIDOS: Readonly<Record<string, string>> = { clubhouse: 'club', 'nighthaven labs': 'labs', 'kafe dostoyevsky': 'kafe' };

export function arteDoMapa(mapa: string, grande = false): string {
  const chave = mapa.trim().toLowerCase();
  const nome = APELIDOS[chave] ?? chave;
  return COM_FOTO.has(nome) ? `/mapas/${nome}${grande ? '' : '-p'}.webp` : '/mapas/outro.svg';
}
