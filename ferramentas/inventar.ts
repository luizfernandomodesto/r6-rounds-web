/**
 * Uma remessa INVENTADA, no mesmo formato da planilha: times, estratégias, jogadores e links que não existem. A mesma
 * semente dá sempre a mesma remessa. Nada aqui foi tirado da planilha de verdade.
 */
import type { Remessa } from '../shared/contrato.ts';

const JOGADORES = ['Pipoca', 'Trovao', 'Zebrinha', 'Marmota', 'Cometa'];
const TIMES = ['Capivaras', 'Araras FC', 'Os Pandas', 'Jacare Team', 'Lobo Guara', 'Polvo Gaming'];
const RIVAIS = ['Quindim', 'Cocada', 'Pamonha', 'Curau', 'Beiju'];
const DA_LIGA: Readonly<Record<string, string>> = { 'Jacare Team': 'Cloud9', 'Lobo Guara': 'M80' };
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
  /** Liga umas coisas estranhas, para as telas mostrarem os avisos: 2 mapas sem tier, 1 placar que não bate, 3 mapas com ban "-"
   *  (não teve) ou "?" (ninguém viu), em 1 de cada 5 mapas um round sem strat e um sem bomb e, no fim, linhas prontas de rounds ainda por jogar. */
  estranhezas?: boolean;
  /** O primeiro dia de treino (padrão: uma data inventada no futuro, para os testes não dependerem de hoje). */
  inicio?: Date;
}

/** Quem costuma matar mais (e morrer menos): um peso por jogador, inventado. */
const FORCA = [1.45, 1.2, 1.0, 0.8, 0.65];
/** Os operadores que cada jogador costuma pegar em cada lado. */
const PREFERIDOS = JOGADORES.map((_, i) => ({ atk: [ATAQUE[i]!, ATAQUE[(i + 3) % ATAQUE.length]!, ATAQUE[(i + 5) % ATAQUE.length]!], def: [DEFESA[i]!, DEFESA[(i + 2) % DEFESA.length]!, DEFESA[(i + 6) % DEFESA.length]!] }));

interface Lance {
  tipo: 'Kill' | 'Died' | 'Plant';
  jogador: number;
  /** Segundos desde o começo da ação. */
  passado: number;
  relogio: string;
  posPlant: string;
}

interface RoundSorteado {
  kills: number[];
  morreu: boolean[];
  objetivo: boolean[];
  umContraX: boolean[];
  lances: Lance[];
  abertura: Lance | null;
}

const relogioDe = (s: number): string => `${Math.floor(s / 60)}:${doisDigitos(s % 60)}`;

/**
 * Um round 5 contra 5 que fecha com o resultado: atacando, sem plantar só se ganha matando os cinco; na defesa, quem
 * perde todo mundo perde o round; ninguém mata depois de morto.
 */
function sortearRound(r: () => number, atacando: boolean, ganhou: boolean, forca: readonly number[]): RoundSorteado {
  const inteiro = (a: number, b: number): number => a + Math.floor(r() * (b - a + 1));
  const plantamos = atacando && r() < (ganhou ? 0.45 : 0.25);
  const plantaram = !atacando && r() < (ganhou ? 0.15 : 0.45);
  let k: number;
  let m: number;
  if (ganhou) {
    if (atacando) [k, m] = plantamos && r() < 0.6 ? [inteiro(1, 4), inteiro(0, 5)] : [5, inteiro(0, 4)];
    else if (plantaram) [k, m] = [inteiro(2, 4), inteiro(0, 4)];
    else [k, m] = r() < 0.75 ? [5, inteiro(0, 4)] : [inteiro(0, 3), inteiro(0, 4)];
  } else if (atacando) {
    if (plantamos) [k, m] = [inteiro(0, 4), inteiro(3, 5)];
    else [k, m] = r() < 0.8 ? [inteiro(0, 4), 5] : [inteiro(0, 4), inteiro(0, 4)];
  } else [k, m] = plantaram ? [inteiro(0, 4), inteiro(2, 5)] : [inteiro(0, 4), 5];

  // a ordem das kills e mortes; quem acaba com um time inteiro é o último lance
  const ordem: ('Kill' | 'Died')[] = [...Array<'Kill'>(k).fill('Kill'), ...Array<'Died'>(m).fill('Died')];
  for (let i = ordem.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [ordem[i], ordem[j]] = [ordem[j]!, ordem[i]!];
  }
  const fim = k === 5 ? 'Kill' : m === 5 ? 'Died' : null;
  if (fim && ordem.at(-1) !== fim) {
    ordem.splice(ordem.lastIndexOf(fim), 1);
    ordem.push(fim);
  }

  const vivos = [true, true, true, true, true];
  const escolher = (peso: (i: number) => number): number => {
    const total = vivos.reduce((s, v, i) => s + (v ? peso(i) : 0), 0);
    let x = r() * total;
    for (let i = 0; i < 5; i++) {
      if (!vivos[i]) continue;
      x -= peso(i);
      if (x <= 0) return i;
    }
    return vivos.lastIndexOf(true);
  };
  const kills = [0, 0, 0, 0, 0];
  const morreu = [false, false, false, false, false];
  const umContraX = [false, false, false, false, false];
  const quem: number[] = ordem.map((tipo) => {
    if (tipo === 'Kill') {
      const i = escolher((p) => forca[p]!);
      kills[i]!++;
      return i;
    }
    const i = escolher((p) => 1 / forca[p]!);
    vivos[i] = false;
    morreu[i] = true;
    if (vivos.filter(Boolean).length === 1 && ganhou) umContraX[vivos.indexOf(true)] = true;
    return i;
  });

  // as horas: antes do plant o relógio desce; depois, conta o tempo desde o plant
  const plantou = plantamos || plantaram;
  let depois = plantou ? inteiro(0, Math.min(ordem.length, 3)) : 0;
  if (plantou && (fim !== null || ordem.length === 0)) depois = Math.max(depois, ordem.length ? 1 : 0);
  const antes = ordem.length - depois;
  const plant = inteiro(100, 176);
  const horas = (quantas: number, de: number, ate: number): number[] => {
    const escolhidas = new Set<number>();
    while (escolhidas.size < quantas) escolhidas.add(inteiro(de, ate));
    return [...escolhidas].sort((a, b) => a - b);
  };
  const semPlant = horas(antes, 8, plantou ? plant - 2 : 178);
  const comPlant = horas(depois, 1, 44);
  const lances: Lance[] = ordem.map((tipo, i): Lance => {
    if (i < antes) return { tipo, jogador: quem[i]!, passado: semPlant[i]!, relogio: relogioDe(180 - semPlant[i]!), posPlant: '' };
    const s = comPlant[i - antes]!;
    return { tipo, jogador: quem[i]!, passado: plant + s, relogio: '', posPlant: relogioDe(s) };
  });
  const abertura = lances[0] ?? null;

  const objetivo = [false, false, false, false, false];
  if (plantamos) {
    // planta alguém que estava vivo na hora
    const mortosAntes = new Set(lances.slice(0, antes).filter((l) => l.tipo === 'Died').map((l) => l.jogador));
    const de = [0, 1, 2, 3, 4].filter((i) => !mortosAntes.has(i));
    const i = de[Math.floor(r() * de.length)] ?? 0;
    objetivo[i] = true;
    lances.splice(antes, 0, { tipo: 'Plant', jogador: i, passado: plant, relogio: relogioDe(180 - plant), posPlant: '' });
  } else if (plantaram && ganhou) {
    const de = [0, 1, 2, 3, 4].filter((i) => !morreu[i]);
    objetivo[de[Math.floor(r() * de.length)] ?? 0] = true; // quem desativou
  }
  return { kills, morreu, objetivo, umContraX, lances, abertura };
}

/** Quem do outro time matou ou morreu em cada lance: em quase metade das kills, quem acabou de matar um dos nossos (a troca). */
function sortearRivais(r: () => number, lances: readonly Lance[]): string[] {
  const vivos = new Set(RIVAIS);
  let ultimo = '';
  return lances.map(({ tipo }) => {
    if (tipo === 'Plant') return '';
    const quais = [...vivos];
    const sorteado = quais[Math.floor(r() * quais.length)] ?? '';
    if (tipo === 'Died') return (ultimo = sorteado);
    const quem = vivos.has(ultimo) && r() < 0.45 ? ultimo : sorteado;
    vivos.delete(quem);
    return quem;
  });
}

export function inventar({ mapas = 40, semente = 6, folga = 1, estranhezas = false, inicio = new Date(Date.UTC(2031, 0, 5)) }: OpcoesDeInventar = {}): Remessa {
  const r = sorteio(semente);
  // sorteio à parte: os nomes do outro time não mudam o resto da remessa
  const rDosRivais = sorteio(semente + 7919);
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
  const eventos: string[][] = [['Date', 'Team', 'Map', 'Round', 'Side', 'W/L', 'Bomb', 'Player', 'Event', 'Opponent', 'Clock', 'Post-plant', 'Link']];
  const daHomepage: string[][] = [];
  // os mapas mais antigos ainda não têm hora nem operador, como na planilha de verdade antes destas colunas
  const semHora = Math.floor(mapas * 0.3);
  // e o nome do adversário só começou a ser lido depois
  const semRival = Math.floor(mapas * 0.4);

  let doDia: string[] = [];
  for (let m = 0; m < mapas; m++) {
    const dia = new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), inicio.getUTCDate() + Math.floor(m / 3) * folga));
    const data = `${doisDigitos(dia.getUTCMonth() + 1)}/${doisDigitos(dia.getUTCDate())}/${doisDigitos(dia.getUTCFullYear() % 100)}`;
    const inventado = TIMES[Math.floor(m / 3) % TIMES.length]!;
    // dois com nome de time da liga, para as logos da busca de VODs terem o que filtrar (os resultados são sorteados)
    const time = (estranhezas && DA_LIGA[inventado]) || inventado;
    // no mesmo dia não se repete mapa (contra o mesmo time, a kill não diria de qual dos dois é)
    if (m % 3 === 0) doDia = varios(Object.keys(MAPAS), 3);
    const mapa = doDia[m % 3]!;
    const sorteado = String(1 + Math.floor(r() * 3));
    const tier = estranhezas && (m === 4 || m === 17) ? '' : sorteado;
    const semNomes = estranhezas && m % 5 === 3;
    const comecaAtacando = r() < 0.5;
    const bans = { Attack: [varios(DEFESA, 3), varios(ATAQUE, 3)], Defense: [varios(ATAQUE, 3), varios(DEFESA, 3)] };
    // vaga sem ban e ban que ninguém viu
    if (estranhezas && m === 88) bans.Attack[1]![2] = '-';
    if (estranhezas && m === 87) bans.Defense[1]!.fill('-');
    if (estranhezas && m === 86) bans.Attack[1]!.fill('?');
    const placar = { Attack: [0, 0], Defense: [0, 0] };
    const video = `https://video.exemplo/${String(m).padStart(3, '0')}`;
    // a fase de cada jogador muda devagar ao longo dos treinos
    const forca = FORCA.map((f, i) => f * (1 + 0.3 * Math.sin(m / 6 + i * 1.7)));

    for (let n = 1; n <= 12; n++) {
      const lado = n <= 6 === comecaAtacando ? 'Attack' : 'Defense';
      const ganhou = r() < 0.52;
      placar[lado][ganhou ? 0 : 1]!++;
      const sorteada = `(${mapa}) ${um(MAPAS[mapa]!)}`;
      const bomb = semNomes && n === 7 ? '' : sorteada;
      const inicioDoRound = n * 300;
      const link = `${video}?t=${inicioDoRound}`;
      const x = sortearRound(r, lado === 'Attack', ganhou, forca);
      const primeiro = x.abertura;
      const duelo = primeiro ? (primeiro.tipo === 'Kill' ? 'OPK' : 'OPD') : '';
      const ops = JOGADORES.map((_, i) => (m < semHora ? '' : um(PREFERIDOS[i]![lado === 'Attack' ? 'atk' : 'def'])));
      const strat = um(ESTRATEGIAS);
      rounds.push([
        time, '', link, String(n), ...bans[lado].flat(), tier, mapa, bomb, lado, semNomes && n === 4 ? '' : strat, ganhou ? 'W' : 'L', data, duelo, primeiro ? JOGADORES[primeiro.jogador]! : '', '',
        ...JOGADORES.flatMap((_, i) => [String(x.kills[i]), x.morreu[i] ? '1' : '', x.objetivo[i] ? '1' : '']),
        '',
        ...ops,
        ...JOGADORES.map((_, i) => (x.umContraX[i] ? '1' : '')),
      ]);
      const rivais = sortearRivais(rDosRivais, x.lances);
      x.lances.forEach((l, i) => {
        const hora = m >= semHora;
        eventos.push([
          data, time, mapa, String(n), lado, ganhou ? 'W' : 'L', bomb, JOGADORES[l.jogador]!, l.tipo, m >= semRival ? rivais[i]! : '',
          hora ? l.relogio : '', hora ? l.posPlant : '',
          hora ? `${video}?t=${inicioDoRound + 45 + l.passado}` : link,
        ]);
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
  // a planilha já traz prontas as linhas dos próximos rounds: o número e as caixinhas desmarcadas
  if (estranhezas) {
    const titulos = rounds[0]!.map((x) => x.replace(/\s+/g, ' '));
    for (const numero of ['1', '2', '']) rounds.push(titulos.map((x) => (x === 'Round Number' ? numero : / (Died|Objective)$/.test(x) ? 'FALSE' : '')));
  }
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
