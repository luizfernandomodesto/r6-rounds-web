/** Os nomes da fonte, escritos como no resto do site. */

const MAPAS: Readonly<Record<string, string>> = { clubhouse: 'Club', 'kafe-dostoyevsky': 'Kafe', 'nighthaven-labs': 'Labs' };

/** "kafe-dostoyevsky" -> "Kafe". */
export const nomeDoMapa = (slug: string): string => MAPAS[slug] ?? slug.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');

/** "2F Executive Lounge, 2F CEO Office" -> as salas ("Executive Lounge, CEO Office") e o andar ("2F"). */
export function nomeDoBomb(bomb: string): { nome: string; andar: string } {
  const salas = bomb.split(',').map((s) => /^(?:(\d+F|B\d*)\s+)?(.*)$/.exec(s.trim())!);
  const andares = [...new Set(salas.flatMap((s) => s[1] ?? []))];
  return { nome: salas.map((s) => s[2]).filter(Boolean).join(', ') || bomb, andar: andares.join(' / ') };
}

/** A imagem da fonte na largura em que aparece (o servidor dela entrega pronta): as originais passam de 900 KB. */
export const imagemDaFonte = (url: string, largura: number): string => (url ? `${url}${url.includes('?') ? '&' : '?'}imwidth=${largura}` : '');
