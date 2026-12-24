/** A foto de cada mapa do jogo, em telas/public/mapas: a grande (nome.webp) e a pequena (nome-p.webp). Sem foto = fundo liso. */
const COM_FOTO = new Set(['bank', 'border', 'chalet', 'club', 'consulate', 'fortress', 'kafe', 'labs', 'lair', 'villa']);
const APELIDOS: Readonly<Record<string, string>> = { clubhouse: 'club', 'nighthaven labs': 'labs', 'kafe dostoyevsky': 'kafe' };

const chaveDoMapa = (mapa: string): string => {
  const chave = mapa.trim().toLowerCase();
  return APELIDOS[chave] ?? chave;
};

export function arteDoMapa(mapa: string, grande = false): string {
  const nome = chaveDoMapa(mapa);
  return COM_FOTO.has(nome) ? `/mapas/${nome}${grande ? '' : '-p'}.webp` : '/mapas/outro.svg';
}

/** Os outros nomes do mesmo mapa ("Club" também é "clubhouse"), para a busca. */
export const outrosNomesDoMapa = (mapa: string): string[] => Object.entries(APELIDOS).flatMap(([apelido, nome]) => (nome === chaveDoMapa(mapa) ? [apelido] : []));
