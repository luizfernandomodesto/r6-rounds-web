/**
 * Dados INVENTADOS no formato da planilha, para os testes e para quem faz as telas.
 * Times, jogadores, jogadas e links são fictícios. Mesma semente = mesmos dados.
 * As esquisitices da planilha de verdade estão todas aqui: "?", "Not in the VOD", "Not Played", REMAKE,
 * tab no fim do nome, round sem tier, round sem mapa, W/L vazio, placar que não bate, bloco em branco.
 */
import { CATALOGO } from '../../src/catalogo.ts';
import type { Celula, Tabela } from '../../src/tipos.ts';

export interface OpcoesDoGerador {
  semente?: number;
  /** Quantos mapas jogados (12 rounds cada). */
  mapas?: number;
  /** 'texto' = o que a planilha mostra; 'valores' = números, datas seriais e caixinhas de verdade. */
  formato?: 'texto' | 'valores';
  titulos?: 'ingles' | 'portugues';
  /** Parte dos rounds com a hora das kills preenchida, de 0 a 1. */
  comRelogio?: number;
  /** false = só dados certinhos. */
  esquisitices?: boolean;
}

export interface Gerado {
  abas: { 'Dados das Taticas': Tabela; '(Scrim) Homepage': Tabela; 'Kill Timings': Tabela };
}

/** Como o jogador aparece no título das kills, no título "OP", no título "1vX" e na coluna Player. */
export const JOGADORES = [
  { kills: 'Brisa', op: 'Brisa', x: 'Brisa', player: 'Brisa' },
  { kills: 'LME', op: 'Lume', x: 'LME', player: 'Lume' },
  { kills: 'Trovoada', op: 'Trov', x: 'Trov', player: 'Trovoada' },
  { kills: 'Cometa', op: 'Com', x: 'Com', player: 'Cometa' },
  { kills: 'Pinguim', op: 'Pin', x: 'Pin', player: 'Pinguim' },
] as const;

export const TIMES = ['Lobos', 'Farol', 'Maré Alta', 'Os Vizinhos', 'Neblina', 'Girassol'] as const;
const STRATS = ['Default', 'Plano A', 'Plano B', 'Porta Azul', 'escada', 'Telhado', 'Janela Dupla', 'Café Frio'] as const;
const DEFENSORES = ['kai', 'mir', 'aza', 'ban', 'smo', 'wam', 'mut', 'ech'] as const;
const ATACANTES = ['ace', 'the', 'hib', 'sna', 'mon', 'gla', 'yin', 'twi'] as const;

/** Sorteio com semente (mulberry32). */
export function sorteio(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PRIMEIRO_DIA = 46023; // 01/01/26

function dataMostrada(dia: number): string {
  const d = new Date(Date.UTC(1899, 11, 30) + dia * 86_400_000);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${p(d.getUTCMonth() + 1)}/${p(d.getUTCDate())}/${p(d.getUTCFullYear() % 100)}`;
}

export function gerar(op: OpcoesDoGerador = {}): Gerado {
  const { semente = 1, mapas = 12, formato = 'texto', titulos = 'ingles', comRelogio = 0, esquisitices = true } = op;
  const r = sorteio(semente);
  const de = <T>(l: readonly T[]): T => l[Math.floor(r() * l.length)] as T;
  const texto = formato === 'texto';
  const pt = titulos === 'portugues';
  const data = (dia: number): Celula => (texto ? dataMostrada(dia) : dia);
  const num = (n: number): Celula => (texto ? String(n) : n);
  const cx = (b: boolean): Celula => (texto ? (b ? 'TRUE' : 'FALSE') : b);
  const hora = (s: number): Celula => (texto ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : s / 1440);
  const tres = (l: readonly string[]): string[] => {
    const resto = [...l];
    return [0, 1, 2].map(() => resto.splice(Math.floor(r() * resto.length), 1)[0] as string);
  };

  const tituloDosRounds: Celula[] = [
    'Team Name', 'HIGHLIGHT', 'Round URL', 'Round \nNumber',
    ...[1, 2, 3].map((n) => `Ban ${n} ${pt ? 'Nosso' : 'Faísca'}`),
    ...[1, 2, 3].map((n) => `Ban ${n} ${pt ? 'Inimigo' : 'Enemy'}`),
    'Tier', 'Map', 'Bomb', 'Side', 'Strat', 'W OR L', 'Date', 'OPK OR \nOPD', pt ? 'Nome' : 'Player', '',
    ...JOGADORES.flatMap((j) => [`${j.kills}\nKills`, `${j.kills}\nDied`, `${j.kills}\n${pt ? 'Objetive' : 'Objective'}`]),
    '',
    ...JOGADORES.map((j) => `${j.op}\nOP`),
    ...JOGADORES.map((j) => `${j.x}\n1vX`),
  ];
  const rounds: Celula[][] = [tituloDosRounds];
  const eventos: Celula[][] = [
    ['Date', 'Team', 'Map', 'Round', 'Side', 'W/L', 'Bomb', 'Player', 'Event', 'Clock', 'Post-plant', 'Link'],
  ];
  const linhasDaHomepage: Celula[][] = [];
  const LADO = pt ? { atk: 'Ataque', def: 'Defesa' } : { atk: 'Attack', def: 'Defense' };

  for (let m = 0; m < mapas; m++) {
    const dia = PRIMEIRO_DIA + Math.floor(m / 3) * 2;
    const time = TIMES[Math.floor(m / 3) % TIMES.length] as string;
    const tier = (Math.floor(m / 3) % 3) + 1;
    const mapa = CATALOGO[(m * 7 + semente) % CATALOGO.length] as (typeof CATALOGO)[number];
    const video = `https://video.exemplo/${semente}-${Math.floor(m / 3)}`;
    const comecaNoAtaque = r() < 0.5;
    const bans = { atk: { nossos: tres(DEFENSORES), deles: tres(ATACANTES) }, def: { nossos: tres(ATACANTES), deles: tres(DEFENSORES) } };
    const placar = { atk: [0, 0], def: [0, 0] } as { atk: [number, number]; def: [number, number] };
    const esquisito = esquisitices ? m % 12 : -1;

    for (let n = 1; n <= 12; n++) {
      const lado: 'atk' | 'def' = n <= 6 === comecaNoAtaque ? 'atk' : 'def';
      const bomb = esquisito === 2 && n === 4 ? '?' : de(mapa.bombs);
      const ganhou = r() < 0.55;
      const vazio = esquisito === 3 && n > 6; // segunda metade ainda sem W/L e sem kills
      const foraDoVod = esquisito === 5 && n <= 2;
      const naoJogado = esquisito === 8 && n === 12;
      const remake = esquisito === 9 && n === 1;
      const fim = '\t'.repeat(esquisito === 1 && n === 12 ? 1 : 0);
      const url = `${video}?t=${m * 1000 + n * 60}`;
      const linha: Celula[] = [];
      const aviso = foraDoVod ? 'Not in the VOD' : naoJogado ? 'Not Played' : null;
      if (!aviso && !remake) placar[lado][ganhou ? 0 : 1]++;

      const kills = JOGADORES.map(() => 0);
      const mortos = JOGADORES.map(() => false);
      const total = Math.floor(r() * 4) + (ganhou ? 2 : 0);
      for (let k = 0; k < total; k++) {
        const i = Math.floor(r() * 5);
        kills[i] = (kills[i] ?? 0) + 1;
      }
      const nMortes = Math.floor(r() * (ganhou ? 4 : 6));
      for (let k = 0; k < nMortes; k++) mortos[Math.floor(r() * 5)] = true;
      const comKill = kills.flatMap((k, i) => (k > 0 ? [i] : []));
      const comMorte = mortos.flatMap((d, i) => (d ? [i] : []));
      const opk = comKill.length > 0 && (comMorte.length === 0 || r() < 0.55);
      const dono = opk ? de(comKill) : comMorte.length > 0 ? de(comMorte) : null;
      const plantou = lado === 'atk' ? r() < 0.4 : r() < 0.1;
      const donoDoObjetivo = plantou ? Math.floor(r() * 5) : -1;
      const strat = r() < 0.15 ? '' : de(STRATS);

      const pronto = !vazio && !aviso && !remake;
      linha.push(
        time + fim, '', aviso ? '' : url, num(n),
        ...(aviso ? Array(6).fill(aviso) : [0, 1, 2].map((i) => bans[lado].nossos[i]).concat([0, 1, 2].map((i) => bans[lado].deles[i]))),
        aviso ?? (esquisito === 4 && n === 10 ? '' : num(tier)),
        aviso ?? (esquisito === 10 ? '' : mapa.nome),
        aviso ?? bomb, aviso ?? LADO[lado], aviso ?? strat,
        aviso ?? (remake ? 'REMAKE' : vazio ? '' : ganhou ? (r() < 0.5 ? 'w' : 'W') : r() < 0.5 ? 'l' : 'L'),
        aviso ?? data(dia),
        aviso ?? (pronto && dono !== null ? (opk ? 'OPK' : 'OPD') : ''),
        aviso ?? (pronto && dono !== null ? (JOGADORES[dono] as (typeof JOGADORES)[number]).player : ''),
        '',
      );
      JOGADORES.forEach((_, i) => {
        const interroga = esquisito === 7 && n === 5;
        linha.push(pronto ? (interroga ? '?' : num(kills[i] ?? 0)) : '', cx(pronto && (mortos[i] ?? false)), cx(pronto && donoDoObjetivo === i));
      });
      linha.push('', ...JOGADORES.map(() => ''), ...JOGADORES.map((_, i) => (pronto && ganhou && n % 5 === 0 && i === dono ? cx(true) : '')));
      rounds.push(linha);

      if (!pronto || (esquisito === 7 && n === 5)) continue;
      const comHora = r() < comRelogio;
      const horaDoPlant = plantou && lado === 'atk' ? 20 + Math.floor(r() * 60) : null;
      const base: Celula[] = [data(dia), time, esquisito === 10 ? '' : mapa.nome, num(n), LADO[lado], ganhou ? 'W' : 'L', bomb];
      const link: Celula[] = esquisito === 6 ? [] : [url];
      const linhaDoEvento = (i: number, tipo: string, primeiro: boolean): void => {
        const s = primeiro ? 150 + Math.floor(r() * 25) : 25 + Math.floor(r() * 120);
        const depois = horaDoPlant !== null && s < horaDoPlant;
        const semLer = !primeiro && r() < 0.05;
        const c: Celula = !comHora ? '' : semLer ? '?' : depois ? '' : hora(s);
        const pp: Celula = comHora && !semLer && depois ? hora(Math.min(44, (horaDoPlant as number) - s)) : '';
        eventos.push([...base, (JOGADORES[i] as (typeof JOGADORES)[number]).kills, tipo, ...(link.length || comHora ? [c, pp, ...link] : [])]);
      };
      kills.forEach((k, i) => {
        for (let q = 0; q < k; q++) linhaDoEvento(i, 'Kill', opk && i === dono && q === 0);
        if (mortos[i]) linhaDoEvento(i, 'Died', !opk && i === dono);
      });
      if (horaDoPlant !== null) {
        eventos.push([...base, (JOGADORES[donoDoObjetivo] as (typeof JOGADORES)[number]).kills, 'Plant', comHora ? hora(horaDoPlant) : '', '', ...link]);
      }
    }

    const soma = [placar.atk[0] + placar.def[0], placar.atk[1] + placar.def[1]] as const;
    const escrito = esquisito === 11 ? `${soma[1]}x${soma[0]}` : `${soma[0]}x${soma[1]}`;
    const bloco = (b: { nossos: string[]; deles: string[] }): Celula[] =>
      [...b.nossos, ...b.deles].flatMap((x, i) => [esquisitices && m % 5 === 0 && i === 5 ? '-' : m % 4 === 0 ? x.toUpperCase() : x, '']);
    const p2 = (x: readonly [number, number]): Celula[] => [num(x[0]), num(x[1]), `${x[0]}x${x[1]}`];
    linhasDaHomepage.push([
      '', data(dia), time, num(tier), mapa.nome, ...p2(placar.atk), ...bloco(bans.atk), ...p2(placar.def), ...bloco(bans.def),
      escrito, soma[0] > soma[1] ? 'W' : soma[0] < soma[1] ? 'L' : 'T', m % 9 === 4 ? 'Part 1 / Part 2' : 'Link', '', '', cx(true), '', '', '', '', cx(m % 2 === 0), '', cx(false), cx(true), cx(true), '',
      // As listas de ícones que ficam à direita da tabela, com títulos ATK e DEF de novo.
      ATACANTES[m % 8] as string, 'https://icones.exemplo/a.png', DEFENSORES[m % 8] as string, 'https://icones.exemplo/d.png',
    ]);
  }

  // Blocos em branco no fim, só com o número do round e as caixinhas.
  for (let n = 1; n <= 12; n++) {
    const vazia: Celula[] = Array(tituloDosRounds.length).fill('');
    vazia[3] = num(n);
    for (let i = 0; i < 5; i++) {
      vazia[21 + 3 * i] = cx(false);
      vazia[22 + 3 * i] = cx(false);
    }
    rounds.push(vazia);
  }

  const topo: Celula[][] = Array.from({ length: 49 }, () => []);
  topo[1] = ['', '', '', 'Painel de exemplo'];
  topo[8] = ['', 'Specify\nOpponent', cx(false), '', '', '', '', 'Maps', 'Total Scrims'];
  const tituloDaHomepage: Celula[] = [
    '', 'DAY', 'TEAM', 'Tier', ' MAP', 'our points', 'Enemy Points', 'ATK', 'FAÍSCA BANS', '', '', '', '', '', 'ENEMY BANS', '', '', '', '', '',
    'our points', 'Enemy Points', 'DEF', 'FAÍSCA BANS', '', '', '', '', '', 'ENEMY BANS', '', '', '', '', '', 'RESULT', 'W L T', 'VOD LINK', '', '',
    'OPK & \nOPD', '', '', '', '', 'Others \nInd. Stats', '', 'Strats \nStats', 'Bomb \nStats', 'Homepage \nInfo', '', 'ATK', '', 'DEF', '',
  ];
  return {
    abas: {
      'Dados das Taticas': rounds,
      '(Scrim) Homepage': [...topo, tituloDaHomepage, ...linhasDaHomepage.reverse()],
      'Kill Timings': eventos,
    },
  };
}
