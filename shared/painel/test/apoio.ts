import type { Celula, Tabela } from '../src/index.ts';
import { lerPlanilha } from '../src/index.ts';

/** Uma aba de rounds pequena, escrita à mão, com dois jogadores inventados. */
export const TITULOS = [
  'Team Name', 'Round URL', 'Round \nNumber', 'Tier', 'Map', 'Bomb', 'Side', 'Strat', 'W OR L', 'Date', 'OPK OR \nOPD', 'Player',
  'Brisa\nKills', 'Brisa\nDied', 'Brisa\nObjective', 'LME\nKills', 'LME\nDied', 'LME\nObjective',
  'Brisa\nOP', 'Lume\nOP', 'Brisa\n1vX', 'LME\n1vX',
] as const;

export interface RoundDeTeste {
  time?: string;
  n?: string;
  tier?: string;
  mapa?: string;
  bomb?: string;
  lado?: string;
  strat?: string;
  wl?: string;
  dia?: string;
  duelo?: string;
  quem?: string;
  /** kills, morreu e objetivo da Brisa e do LME: "2 T F 0 F F" */
  k?: string;
  x?: [string, string];
  url?: string;
}

const CX: Record<string, string> = { T: 'TRUE', F: 'FALSE', '-': '' };

export function linha(r: RoundDeTeste): Celula[] {
  const k = (r.k ?? '- F F - F F').split(' ').map((c) => CX[c] ?? c);
  return [
    r.time ?? 'Lobos', r.url ?? '', r.n ?? '1', r.tier ?? '1', r.mapa ?? 'Bank', r.bomb ?? '(Bank) CEO', r.lado ?? 'Attack', r.strat ?? '',
    r.wl ?? '', r.dia ?? '01/05/26', r.duelo ?? '', r.quem ?? '', ...k, '', '', ...(r.x ?? ['', '']),
  ];
}

export interface MapaDeTeste {
  dia?: string;
  time?: string;
  tier?: string;
  mapa?: string;
  atk?: string;
  def?: string;
  total?: string;
}

export function homepage(mapas: MapaDeTeste[]): Tabela {
  return [
    ['', 'painel de cima'],
    ['DAY', 'TEAM', 'Tier', ' MAP', 'ATK', 'FAÍSCA BANS', '', '', 'ENEMY BANS', '', '', 'DEF', 'FAÍSCA BANS', '', '', 'ENEMY BANS', '', '', 'RESULT', 'VOD LINK'],
    ...mapas.map((m) => [
      m.dia ?? '01/05/26', m.time ?? 'Lobos', m.tier ?? '1', m.mapa ?? 'Bank', m.atk ?? '3x3', 'kai', 'mir', 'aza', 'ace', 'the', '-',
      m.def ?? '4x2', 'sna', 'mon', '?', 'ban', 'smo', 'wam', m.total ?? '', 'Link',
    ]),
  ];
}

export function ler(rounds: RoundDeTeste[], mapas: MapaDeTeste[] = [], eventos?: Tabela) {
  return lerPlanilha({
    'Dados das Taticas': [TITULOS, ...rounds.map(linha)],
    '(Scrim) Homepage': homepage(mapas),
    'Kill Timings': eventos ?? [['Date', 'Team', 'Map', 'Round', 'Side', 'W/L', 'Bomb', 'Player', 'Event', 'Clock', 'Post-plant', 'Link']],
  });
}
