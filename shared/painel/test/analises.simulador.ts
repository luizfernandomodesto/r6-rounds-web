/**
 * Rounds INVENTADOS jogados de mentira, um lance de cada vez, para as análises: times, jogadores, adversários,
 * operadores e links são fictícios. O simulador sabe a verdade (ordem, vivos, último vivo), e os testes
 * comparam com o que as contas tiram das tabelas. As linhas da Kill Timings saem embaralhadas dentro de cada
 * round, como ficam quando alguém preenche à mão.
 */
import { JOGADORES, TIMES, sorteio } from '../fixtures/gerador/gerador.ts';
import { CATALOGO } from '../src/catalogo.ts';
import { anexarOponentes } from '../src/analises/selecao.ts';
import { lerPlanilha } from '../src/index.ts';
import type { Celula, Dados, Tabela } from '../src/tipos.ts';

export interface OpcoesDaSimulacao {
  semente?: number;
  mapas?: number;
  /** Coluna "Opponent" na Kill Timings. */
  oponentes?: boolean;
  /** Chance de cada lance ser uma morte do outro time que ninguém nosso causou (não aparece na aba). */
  invisiveis?: number;
}

export interface LanceDeVerdade {
  /** Linha da aba Kill Timings. */
  linha: number;
  tipo: 'kill' | 'morte' | 'plant';
  jogador: number;
  /** Vivos antes do lance, de verdade. */
  nos: number;
  eles: number;
  relogio: number | null;
  posPlant: number | null;
  /** Quem morreu (kill) ou quem matou (morte). */
  outro: string;
  /** Segundo do vídeo que vai no link. */
  momento: number;
  /** Posição na ordem verdadeira do round. */
  ordem: number;
}

export interface RoundDeVerdade {
  lado: 'atk' | 'def';
  ganhou: boolean;
  lances: LanceDeVerdade[];
  /** Alguma morte do outro time não apareceu na aba. */
  temInvisivel: boolean;
}

export const RIVAIS = ['Rival Um', 'Rival Dois', 'Rival Três', 'Rival Quatro', 'Rival Cinco'] as const;
const OPS = { atk: ['ace', 'the', 'hib', 'sna', 'mon', 'gla', 'yin', 'twi'], def: ['kai', 'mir', 'aza', 'ban', 'smo', 'wam', 'mut', 'ech'] };
const PRIMEIRO_DIA = 46023;

const relogioTexto = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const dataTexto = (dia: number): string => {
  const d = new Date(Date.UTC(1899, 11, 30) + dia * 86_400_000);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${p(d.getUTCMonth() + 1)}/${p(d.getUTCDate())}/${p(d.getUTCFullYear() % 100)}`;
};

export interface Simulacao {
  abas: { 'Dados das Taticas': Tabela; '(Scrim) Homepage': Tabela; 'Kill Timings': Tabela };
  /** Na ordem das linhas da aba dos rounds. */
  verdade: RoundDeVerdade[];
  dados: Dados;
}

export function simular(op: OpcoesDaSimulacao = {}): Simulacao {
  const { semente = 1, mapas = 20, oponentes = false, invisiveis = 0 } = op;
  const r = sorteio(semente);
  const de = <T>(l: readonly T[]): T => l[Math.floor(r() * l.length)] as T;
  const embaralhar = <T>(l: T[]): T[] => {
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [l[i], l[j]] = [l[j]!, l[i]!];
    }
    return l;
  };

  const rounds: Celula[][] = [[
    'Team Name', 'Round URL', 'Round \nNumber', 'Tier', 'Map', 'Bomb', 'Side', 'Strat', 'W OR L', 'Date', 'OPK OR \nOPD', 'Player',
    ...JOGADORES.flatMap((j) => [`${j.kills}\nKills`, `${j.kills}\nDied`, `${j.kills}\nObjective`]),
    ...JOGADORES.map((j) => `${j.op}\nOP`),
    ...JOGADORES.map((j) => `${j.x}\n1vX`),
  ]];
  const eventos: Celula[][] = [[
    'Date', 'Team', 'Map', 'Round', 'Side', 'W/L', 'Bomb', 'Player', 'Event', ...(oponentes ? ['Opponent'] : []), 'Clock', 'Post-plant', 'Link',
  ]];
  const homepage: Celula[][] = [];
  const verdade: RoundDeVerdade[] = [];

  for (let m = 0; m < mapas; m++) {
    const dia = PRIMEIRO_DIA + Math.floor(m / 3) * 3;
    const time = TIMES[Math.floor(m / 3) % TIMES.length] as string;
    const tier = (Math.floor(m / 4) % 3) + 1;
    const mapa = CATALOGO[(m * 3 + semente) % CATALOGO.length]!;
    const video = `SIM${semente}v${String(m).padStart(5, '0')}`;
    const comecaNoAtaque = r() < 0.5;
    const placar = { atk: [0, 0] as [number, number], def: [0, 0] as [number, number] };

    for (let n = 1; n <= 10; n++) {
      const lado: 'atk' | 'def' = n <= 5 === comecaNoAtaque ? 'atk' : 'def';
      const inicio = 100 + m * 3600 + n * 300 + 0.5;
      const bomb = de(mapa.bombs);
      const vivos = [0, 1, 2, 3, 4];
      const rivais = [...RIVAIS] as string[];
      const kills = [0, 0, 0, 0, 0];
      const mortes = [0, 0, 0, 0, 0];
      const objetivos = [0, 0, 0, 0, 0];
      const lances: LanceDeVerdade[] = [];
      let temInvisivel = false;
      let t = 0;
      let plant: number | null = null;
      let ganhou: boolean | null = null;

      const anotar = (tipo: LanceDeVerdade['tipo'], jogador: number, outro: string): void => {
        lances.push({
          linha: 0, tipo, jogador, nos: vivos.length, eles: rivais.length, outro,
          relogio: plant === null ? Math.ceil(180 - t) : null,
          posPlant: plant === null ? null : Math.floor(t - plant),
          momento: Math.floor(inicio + 45 + t - 5),
          ordem: lances.length,
        });
      };

      while (ganhou === null) {
        // às vezes dois lances quase juntos (mesmo segundo no relógio)
        t += r() < 0.18 ? r() * 0.6 : 1 + r() * 22;
        if (plant === null && t >= 180) {
          ganhou = lado === 'def';
          break;
        }
        if (plant !== null && t - plant >= 45) {
          ganhou = lado === 'atk';
          break;
        }
        const atacantes = lado === 'atk' ? vivos.length : rivais.length;
        const defensores = lado === 'atk' ? rivais.length : vivos.length;
        if (plant === null && atacantes > 0 && t > 40 && r() < 0.14) {
          if (lado === 'atk') {
            const quem = de(vivos);
            objetivos[quem] = 1;
            anotar('plant', quem, '');
          } else anotar('plant', -1, '');
          plant = t;
          continue;
        }
        if (plant !== null && defensores > 0 && (atacantes === 0 ? r() < 0.7 : r() < 0.05)) {
          if (lado === 'def') objetivos[de(vivos)] = 1;
          ganhou = lado === 'def';
          break;
        }
        if (vivos.length === 0 || rivais.length === 0) continue;
        if (r() < invisiveis) {
          rivais.splice(Math.floor(r() * rivais.length), 1);
          temInvisivel = true;
        } else if (r() < 0.53) {
          const quem = de(vivos);
          const vitima = de(rivais);
          anotar('kill', quem, vitima);
          rivais.splice(rivais.indexOf(vitima), 1);
          kills[quem]!++;
        } else {
          const morto = de(vivos);
          anotar('morte', morto, de(rivais));
          vivos.splice(vivos.indexOf(morto), 1);
          mortes[morto] = 1;
        }
        // eliminação
        const semAtaque = (lado === 'atk' ? vivos.length : rivais.length) === 0;
        const semDefesa = (lado === 'atk' ? rivais.length : vivos.length) === 0;
        if (semDefesa) ganhou = lado === 'atk';
        else if (semAtaque && plant === null) ganhou = lado === 'def';
      }

      placar[lado][ganhou ? 0 : 1]++;
      const url = `https://www.youtube.com/watch?v=${video}&t=${Math.floor(inicio)}s`;
      const primeiro = lances.find((l) => l.tipo !== 'plant');
      const ops = embaralhar([...OPS[lado]]).slice(0, 5);
      rounds.push([
        time, url, String(n), String(tier), mapa.nome, bomb, lado === 'atk' ? 'Attack' : 'Defense', 'Default',
        ganhou ? 'W' : 'L', dataTexto(dia),
        primeiro ? (primeiro.tipo === 'kill' ? 'OPK' : 'OPD') : '', primeiro ? JOGADORES[primeiro.jogador]!.player : '',
        ...JOGADORES.flatMap((_, i) => [String(kills[i]), mortes[i] ? 'TRUE' : 'FALSE', objetivos[i] ? 'TRUE' : 'FALSE']),
        ...ops,
        ...JOGADORES.map((_, i) => (ganhou && vivos.length === 1 && vivos[0] === i && r() < 0.5 ? 'TRUE' : '')),
      ]);
      for (const l of embaralhar([...lances])) {
        l.linha = eventos.length + 1;
        eventos.push([
          dataTexto(dia), time, mapa.nome, String(n), lado === 'atk' ? 'Attack' : 'Defense', ganhou ? 'W' : 'L', bomb,
          l.jogador < 0 ? 'Enemy' : JOGADORES[l.jogador]!.kills,
          l.tipo === 'kill' ? 'Kill' : l.tipo === 'morte' ? 'Died' : 'Plant',
          ...(oponentes ? [l.outro] : []),
          l.relogio === null ? '' : relogioTexto(l.relogio),
          l.posPlant === null ? '' : relogioTexto(l.posPlant),
          `https://www.youtube.com/watch?v=${video}&t=${l.momento}s`,
        ]);
      }
      verdade.push({ lado, ganhou, lances, temInvisivel });
    }

    const p = (x: [number, number]): string => `${x[0]}x${x[1]}`;
    homepage.push([dataTexto(dia), time, String(tier), mapa.nome, p(placar.atk), 'ace', 'the', 'mon', 'kai', 'mir', 'aza', p(placar.def), 'kai', 'mir', 'aza', 'ace', 'the', 'mon', p([placar.atk[0] + placar.def[0], placar.atk[1] + placar.def[1]]), 'Link']);
  }

  const abas = {
    'Dados das Taticas': rounds as Tabela,
    '(Scrim) Homepage': [
      ['DAY', 'TEAM', 'Tier', ' MAP', 'ATK', 'FAÍSCA BANS', '', '', 'ENEMY BANS', '', '', 'DEF', 'FAÍSCA BANS', '', '', 'ENEMY BANS', '', '', 'RESULT', 'VOD LINK'],
      ...homepage.reverse(),
    ] as Tabela,
    'Kill Timings': eventos as Tabela,
  };
  return { abas, verdade, dados: anexarOponentes(lerPlanilha(abas), abas) };
}
