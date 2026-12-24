/**
 * Mapas e bombs do jogo, na ordem em que a planilha os mostra. Nada aqui é dado do time:
 * são os nomes do jogo. Mapa ou bomb novo que aparecer nos dados entra sozinho no fim da lista.
 */
import type { Catalogo, Dados, MapaDoCatalogo } from './tipos.ts';

function mapa(nome: string, bombs: string[], mais: Partial<MapaDoCatalogo> = {}): MapaDoCatalogo {
  const chave = (b: string): string => `(${nome}) ${b}`;
  return {
    nome,
    naHomepage: true,
    ...mais,
    bombs: bombs.map(chave),
    ...(mais.ordemNoBombStats ? { ordemNoBombStats: mais.ordemNoBombStats.map(chave) } : {}),
    ...(mais.bombsQueAPlanilhaPerde ? { bombsQueAPlanilhaPerde: mais.bombsQueAPlanilhaPerde.map(chave) } : {}),
  };
}

export const CATALOGO: Catalogo = [
  mapa('Bank', ['Basement', 'Open Area', 'Tellers', 'CEO']),
  // Na aba Bomb Stats o rótulo está "Custom" e nos rounds é "Customs": lá ele dá sempre 0.
  mapa('Border', ['Bathroom', 'Vents', 'Customs', 'Armory'], { bombsQueAPlanilhaPerde: ['Customs'] }),
  mapa('Chalet', ['Garage', 'Bar', 'Dining', 'Master']),
  mapa('Club', ['Church', 'Bar', 'Gym', 'CCTV']),
  mapa('Consulate', ['Garage', 'Piano', 'Tellers', 'CEO'], { naHomepage: false }),
  mapa('Fortress', ['Kitchen', 'Hammam', 'Office', 'Games']),
  mapa('Kafe', ['Kitchen', 'Reading', 'Mining', 'Bar']),
  mapa('Labs', ['Basement', 'Storage', 'Kitchen', 'CCTV']),
  mapa('Lair', ['Basement', 'Bunks', 'Armory', 'Master']),
  mapa('Villa', ['Trophy', 'Maps', 'Kitchen', 'Basement'], {
    ordemNoBombStats: ['Basement', 'Kitchen', 'Trophy', 'Maps'],
  }),
];

/** Nome curto do bomb: "(Bank) CEO" -> "CEO". */
export function bombCurto(bomb: string): string {
  return bomb.replace(/^\([^)]*\)\s*/, '');
}

/** O catálogo mais os mapas que só existem nos dados (temporada nova), no fim. */
export function mapasConhecidos(dados: Dados, catalogo: Catalogo = CATALOGO): MapaDoCatalogo[] {
  const lista: MapaDoCatalogo[] = [...catalogo];
  const vistos = new Set(catalogo.map((m) => m.nome.toLowerCase()));
  const novos = new Map<string, MapaDoCatalogo>();
  const pegar = (nome: string): MapaDoCatalogo | undefined => {
    const chave = nome.toLowerCase();
    if (nome === '' || vistos.has(chave)) return undefined;
    let m = novos.get(chave);
    if (!m) {
      m = { nome, naHomepage: false, bombs: [] };
      novos.set(chave, m);
      lista.push(m);
    }
    return m;
  };
  for (const j of dados.mapas) pegar(j.mapa);
  for (const r of dados.rounds) {
    if (r.situacao !== 'normal') continue;
    const m = pegar(r.mapa);
    if (m && r.bomb !== '' && r.bomb !== '?' && !m.bombs.some((b) => b.toLowerCase() === r.bomb.toLowerCase())) {
      m.bombs.push(r.bomb);
    }
  }
  return lista;
}
