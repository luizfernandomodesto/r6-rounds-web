/**
 * Uma remessa INVENTADA, no mesmo formato da planilha: times, estratégias, jogadores e links que não existem. A mesma
 * semente dá sempre a mesma remessa. Nada aqui foi tirado da planilha de verdade.
 */
import type { Remessa } from '../shared/contrato.ts';

const JOGADORES = ['Pipoca', 'Trovao', 'Zebrinha', 'Marmota', 'Cometa'];
const TIMES = ['Capivaras', 'Araras FC', 'Os Pandas', 'Jacare Team', 'Lobo Guara', 'Polvo Gaming'];
// os nomes dos mapas e dos bombs são os do jogo (os mesmos de shared/painel/src/catalogo.ts)
const MAPAS: Record<string, string[]> = {
  Bank: ['Basement', 'Open Area', 'Tellers', 'CEO'],
  Border: ['Bathroom', 'Vents', 'Customs', 'Armory'],
  Chalet: ['Garage', 'Bar', 'Dining', 'Master'],
  Club: ['Church', 'Bar', 'Gym', 'CCTV'],
  Consulate: ['Garage', 'Piano', 'Tellers', 'CEO'],
  Fortress: ['Kitchen', 'Hammam', 'Office', 'Games'],
  Kafe: ['Kitchen', 'Reading', 'Mining', 'Bar'],
  Labs: ['Basement', 'Storage', 'Kitchen', 'CCTV'],
  Lair: ['Basement', 'Bunks', 'Armory', 'Master'],
  Villa: ['Trophy', 'Maps', 'Kitchen', 'Basement'],
};
const ESTRATEGIAS = ['Plano Banana', 'Plano Abacate', 'Plano Manga', 'Plano Caju', 'Default'];
const ATAQUE = ['ace', 'the', 'mav', 'iq', 'nom', 'buc', 'lio', 'sle'];
const DEFESA = ['mir', 'smo', 'vig', 'kai', 'ban', 'jag', 'val', 'leg'];

function sorteio(semente: number): () => number {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const doisDigitos = (n: number): string => String(n).padStart(2, '0');

export interface OpcoesDeInventar {
  mapas?: number;
  semente?: number;
  /** De quantos em quantos dias há treino (3 mapas por dia de treino). */
  folga?: number;
  /** Liga umas coisas estranhas, para as telas mostrarem os avisos: 2 mapas sem tier e 1 placar que não bate. */
  estranhezas?: boolean;
}

export function inventar({ mapas = 40, semente = 6, folga = 1, estranhezas = false }: OpcoesDeInventar = {}): Remessa {
  const r = sorteio(semente);
  const um = <T>(lista: readonly T[]): T => lista[Math.floor(r() * lista.length)]!;
  const varios = (lista: readonly string[], n: number): string[] => [...lista].sort(() => r() - 0.5).slice(0, n);

  const rounds: string[][] = [
    [
      'Team Name', 'HIGHLIGHT', 'Round URL', 'Round \nNumber', 'Ban 1 TIME', 'Ban 2 TIME', 'Ban 3 TIME', 'Ban 1 Enemy', 'Ban 2 Enemy', 'Ban 3 Enemy',
      'Tier', 'Map', 'Bomb', 'Side', 'Strat', 'W OR L', 'Date', 'OPK OR \nOPD', 'Player', '',
      ...JOGADORES.flatMap((j) => [`${j}\nKills`, `${j}\nDied`, `${j}\nObjective`]),
      '',
      ...JOGADORES.map((j) => `${j}\nOP`),
      ...JOGADORES.map((j) => `${j}\n1vX`),
    ],
  ];
  const eventos: string[][] = [['Date', 'Team', 'Map', 'Round', 'Side', 'W/L', 'Bomb', 'Player', 'Event', 'Clock', 'Post-plant', 'Link']];
  const daHomepage: string[][] = [];

  for (let m = 0; m < mapas; m++) {
    const dia = new Date(Date.UTC(2031, 0, 5 + Math.floor(m / 3) * folga));
    const data = `${doisDigitos(dia.getUTCMonth() + 1)}/${doisDigitos(dia.getUTCDate())}/${doisDigitos(dia.getUTCFullYear() % 100)}`;
    const time = TIMES[Math.floor(m / 3) % TIMES.length]!;
    const mapa = um(Object.keys(MAPAS));
    const sorteado = String(1 + Math.floor(r() * 3));
    const tier = estranhezas && (m === 4 || m === 17) ? '' : sorteado;
    const comecaAtacando = r() < 0.5;
    const bans = { Attack: [varios(DEFESA, 3), varios(ATAQUE, 3)], Defense: [varios(ATAQUE, 3), varios(DEFESA, 3)] };
    const placar = { Attack: [0, 0], Defense: [0, 0] };
    const video = `https://video.exemplo/${String(m).padStart(3, '0')}`;

    for (let n = 1; n <= 12; n++) {
      const lado = n <= 6 === comecaAtacando ? 'Attack' : 'Defense';
      const ganhou = r() < 0.52;
      placar[lado][ganhou ? 0 : 1]!++;
      const bomb = `(${mapa}) ${um(MAPAS[mapa]!)}`;
      const duelo = r() < 0.5 ? 'OPK' : 'OPD';
      const link = `${video}?t=${n * 200}`;
      const porJogador = JOGADORES.map(() => ({ kills: Math.floor(r() * r() * 5), morreu: r() < 0.6, objetivo: r() < 0.06 }));
      rounds.push([
        time, '', link, String(n), ...bans[lado].flat(), tier, mapa, bomb, lado, um(ESTRATEGIAS), ganhou ? 'W' : 'L', data, duelo, um(JOGADORES), '',
        ...porJogador.flatMap((p) => [String(p.kills), p.morreu ? '1' : '', p.objetivo ? '1' : '']),
        '',
        ...JOGADORES.map(() => um(lado === 'Attack' ? ATAQUE : DEFESA)),
      ]);
      JOGADORES.forEach((jogador, i) => {
        const relogio = (): string => `${Math.floor(r() * 3)}:${doisDigitos(Math.floor(r() * 60))}`;
        const base = [data, time, mapa, String(n), lado, ganhou ? 'W' : 'L', bomb, jogador];
        for (let k = 0; k < porJogador[i]!.kills; k++) eventos.push([...base, 'Kill', relogio(), '', link]);
        if (porJogador[i]!.morreu) eventos.push([...base, 'Died', relogio(), '', link]);
        if (porJogador[i]!.objetivo) eventos.push([...base, 'Plant', relogio(), '', link]);
      });
    }

    // na Homepage cada ban ocupa duas colunas: a sigla e o ícone (que é uma imagem, sem texto)
    const comIcone = (siglas: string[]): string[] => siglas.flatMap((s) => [s, '']);
    const [aNos, aEles] = placar.Attack as [number, number];
    const [dNos, dEles] = placar.Defense as [number, number];
    const nos = aNos + dNos;
    const eles = aEles + dEles;
    daHomepage.unshift([
      '', data, time, tier, mapa,
      String(aNos), String(aEles), `${aNos}x${aEles}`, ...bans.Attack.flatMap(comIcone),
      String(dNos), String(dEles), `${dNos}x${dEles}`, ...bans.Defense.flatMap(comIcone),
      estranhezas && m === 9 ? `${nos + 1}x${eles}` : `${nos}x${eles}`, nos > eles ? 'W' : nos < eles ? 'L' : 'T', video, '', '', 'TRUE', '', '', '', '', 'TRUE', '', 'TRUE', 'TRUE', 'TRUE',
    ]);
  }
  const vazias = (n: number): string[] => Array<string>(n).fill('');
  const titulosDosMapas = [
    '', 'DAY', 'TEAM', 'Tier', ' MAP', 'our points', 'Enemy Points', 'ATK', 'TIME BANS', ...vazias(5), 'ENEMY BANS', ...vazias(5),
    'our points', 'Enemy Points', 'DEF', 'TIME BANS', ...vazias(5), 'ENEMY BANS', ...vazias(5),
    'RESULT', 'W L T', 'VOD LINK', '', '', 'OPK & \nOPD', '', '', '', '', 'Others \nInd. Stats', '', 'Strats \nStats', 'Bomb \nStats', 'Homepage \nInfo',
  ];
  return {
    formato: 1,
    tabelas: {
      mapas: { primeiraLinha: 50, linhas: [titulosDosMapas, ...daHomepage] },
      rounds: { primeiraLinha: 1, linhas: rounds },
      eventos: { primeiraLinha: 1, linhas: eventos },
    },
  };
}
