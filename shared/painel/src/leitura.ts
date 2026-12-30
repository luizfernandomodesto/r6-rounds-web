/**
 * Leitura: das abas cruas para dados limpos. As colunas são achadas pelo TÍTULO (inglês de hoje ou
 * português de antes, com ou sem quebra de linha), e os jogadores saem dos títulos.
 * O que falta ou está estranho vira aviso; nada aqui derruba o site.
 */
import { Coletor } from './avisos.ts';
import { CATALOGO } from './catalogo.ts';
import type {
  BansDaMetade,
  Catalogo,
  Celula,
  Dados,
  Evento,
  Jogador,
  Lado,
  Linha,
  MapaJogado,
  NomeDaAba,
  Resultado,
  Round,
  Tabela,
  TipoDeEvento,
} from './tipos.ts';
import { caixinha, igual, lerDia, lerPlacar, lerRelogio, limpo, numero, situacao, texto, tier, tituloNormal } from './valores.ts';

/** Uma aba pode vir inteira ou a partir de certa linha (para os números de linha baterem com a planilha). */
export type AbaRecebida = Tabela | { linhas: Tabela; primeiraLinha: number };

// ------------------------------------------------------------------ títulos

export const TITULOS_ROUNDS = {
  adversario: ['teamname', 'team', 'adversario', 'nomedotime'],
  destaque: ['highlight'],
  url: ['roundurl', 'url', 'linkdoround'],
  numero: ['roundnumber', 'round', 'numerodoround'],
  tier: ['tier'],
  mapa: ['map', 'mapa'],
  bomb: ['bomb', 'bombsite'],
  lado: ['side', 'lado'],
  strat: ['strat', 'strategy', 'tatica', 'estrategia'],
  wl: ['worl', 'w/l', 'wl', 'resultado'],
  dia: ['date', 'data'],
  duelo: ['opkoropd', 'opk/opd', 'opkouopd'],
  duelista: ['player', 'nome', 'jogador'],
} as const;

export const TITULOS_MAPAS = {
  dia: ['day', 'date', 'dia', 'data'],
  adversario: ['team', 'teamname', 'adversario', 'opponent'],
  tier: ['tier'],
  mapa: ['map', 'mapa'],
  atk: ['atk', 'attack', 'ataque'],
  def: ['def', 'defense', 'defesa'],
  placar: ['result', 'resultado'],
  link: ['vodlink', 'vod', 'linkdovod'],
} as const;

export const TITULOS_EVENTOS = {
  dia: ['date', 'data', 'day'],
  adversario: ['team', 'teamname', 'adversario'],
  mapa: ['map', 'mapa'],
  numero: ['round', 'roundnumber'],
  lado: ['side', 'lado'],
  wl: ['w/l', 'worl', 'wl', 'resultado'],
  bomb: ['bomb', 'bombsite'],
  jogador: ['player', 'jogador', 'nome'],
  tipo: ['event', 'evento'],
  relogio: ['clock', 'relogio'],
  posPlant: ['post-plant', 'postplant', 'pos-plant', 'posplant'],
  url: ['link', 'roundurl', 'url'],
} as const;

/** Como cada coluna se chama no aviso. */
const NOME_DA_COLUNA: Record<string, string> = {
  adversario: 'Team',
  destaque: 'HIGHLIGHT',
  url: 'Link',
  numero: 'Round',
  tier: 'Tier',
  mapa: 'Map',
  bomb: 'Bomb',
  lado: 'Side',
  strat: 'Strat',
  wl: 'W/L',
  dia: 'Date',
  duelo: 'OPK OR OPD',
  duelista: 'Player',
  jogador: 'Player',
  tipo: 'Event',
  relogio: 'Clock',
  posPlant: 'Post-plant',
  atk: 'ATK',
  def: 'DEF',
  placar: 'RESULT',
  link: 'VOD LINK',
};

export const NOME_DA_ABA: Record<NomeDaAba, string> = {
  rounds: 'Dados das Taticas',
  mapas: '(Scrim) Homepage',
  eventos: 'Kill Timings',
};

const ABAS: Record<string, NomeDaAba> = {
  rounds: 'rounds',
  dadosdastaticas: 'rounds',
  rounddata: 'rounds',
  mapas: 'mapas',
  homepage: 'mapas',
  '(scrim)homepage': 'mapas',
  eventos: 'eventos',
  killtimings: 'eventos',
  relogiodaskills: 'eventos',
};

/** Diz qual das três tabelas é a aba com este nome; null = não é nenhuma. */
export function qualAba(nome: string): NomeDaAba | null {
  return ABAS[tituloNormal(nome)] ?? null;
}

interface Cabecalho<K extends string> {
  /** Posição da linha dos títulos na tabela. */
  em: number;
  titulos: Linha;
  col: Record<K, number>;
}

/** A linha dos títulos é a que tem mais títulos conhecidos (a Homepage tem os painéis em cima dela). */
function acharCabecalho<K extends string>(
  tabela: Tabela,
  dicionario: Record<K, readonly string[]>,
  minimo: number,
): Cabecalho<K> | null {
  const chaves = Object.keys(dicionario) as K[];
  let melhor: { em: number; quantos: number; col: Record<K, number> } | null = null;
  for (let em = 0; em < Math.min(tabela.length, 200); em++) {
    const normais = (tabela[em] ?? []).map(tituloNormal);
    const col = {} as Record<K, number>;
    let quantos = 0;
    for (const k of chaves) {
      const i = normais.findIndex((t) => t !== '' && dicionario[k].includes(t));
      col[k] = i;
      if (i >= 0) quantos++;
    }
    if (quantos >= minimo && (!melhor || quantos > melhor.quantos)) melhor = { em, quantos, col };
  }
  return melhor && { em: melhor.em, titulos: tabela[melhor.em] ?? [], col: melhor.col };
}

// ------------------------------------------------------------------ pedaços

const chaveDeNome = (t: string): string => t.toLowerCase();

function lerLado(c: Celula): Lado | null {
  const t = limpo(c).toLowerCase();
  if (t === 'attack' || t === 'ataque' || t === 'atk') return 'atk';
  if (t === 'defense' || t === 'defesa' || t === 'def') return 'def';
  return null;
}

function lerResultado(wl: string): Resultado | null {
  return wl === 'W' || wl === 'L' ? wl : null;
}

/** Devolve sempre o mesmo texto para "Bank" e "bank"; o que não está na lista fica como está. */
function padronizador(nomes: Iterable<string>): (t: string) => { nome: string; conhecido: boolean } {
  const m = new Map<string, string>();
  for (const n of nomes) m.set(chaveDeNome(n), n);
  return (t) => {
    const n = m.get(chaveDeNome(t));
    return n === undefined ? { nome: t, conhecido: false } : { nome: n, conhecido: true };
  };
}

function nomeDoTime(c: Celula): { adversario: string; adversarioNaCelula?: string } {
  const cru = texto(c);
  const bom = limpo(cru);
  return bom === cru ? { adversario: bom } : { adversario: bom, adversarioNaCelula: cru };
}

/** Uma célula escrita e mais nada, fora o número do round e as caixinhas desmarcadas: é sujeira (um valor colado embaixo da tabela por engano). */
const umValorSo = (l: Linha, doNumero = -1): boolean => l.filter((celula, i) => i !== doNumero && !/^(false|falso)?$/i.test(limpo(celula))).length <= 1;

const SITUACOES = new Set(['not in the vod', 'not played']);

function anotarDia(col: Coletor, aba: NomeDaAba, c: Celula, dia: number | null, linha: number): void {
  if (dia === null && limpo(c) !== '' && !SITUACOES.has(limpo(c).toLowerCase())) {
    col.anotar(aba, 'dia-ilegivel', '', linha);
  }
}

// ------------------------------------------------------------------ rounds

interface ColunasDoJogador {
  kills: number;
  died: number;
  objetivo: number;
  op: number;
  umContraX: number;
}

/** Tira o jogador do título: "Fulano\nKills" -> "Fulano". */
function prefixo(c: Celula, fim: RegExp): string | null {
  const t = limpo(texto(c).replace(/\s+/g, ' '));
  const m = fim.exec(t);
  return m && m.index > 0 ? limpo(t.slice(0, m.index)) : null;
}

const FINS = {
  kills: /\s*kills$/i,
  died: /\s*(died|morreu|mortes)$/i,
  objetivo: /\s*objec?ti(ve|vo)$/i,
  op: /\s+op$/i,
  umContraX: /\s*1vx$/i,
} as const;

function acharJogadores(titulos: Linha, col: Coletor): { jogadores: Jogador[]; colunas: ColunasDoJogador[] } {
  type Achada = { nome: string; i: number };
  const achar = (fim: RegExp): Achada[] => {
    const r: Achada[] = [];
    titulos.forEach((t, i) => {
      const nome = prefixo(t, fim);
      if (nome !== null) r.push({ nome, i });
    });
    return r;
  };
  const listas = {
    kills: achar(FINS.kills),
    died: achar(FINS.died),
    objetivo: achar(FINS.objetivo),
    op: achar(FINS.op),
    umContraX: achar(FINS.umContraX),
  };
  const jogadores: Jogador[] = listas.kills.map((k) => ({ nome: k.nome, apelidos: [] }));
  const donos = new Map(jogadores.map((j, n) => [chaveDeNome(j.nome), n]));
  // Primeiro pelo nome igual; senão, pela posição (o nome pode vir abreviado: a 3ª coluna "OP" é do 3º jogador).
  const casar = (lista: Achada[], n: number): number => {
    const nome = jogadores[n]?.nome ?? '';
    const mesmo = lista.find((x) => igual(x.nome, nome));
    if (mesmo) return mesmo.i;
    const naPosicao = lista.length === jogadores.length ? lista[n] : undefined;
    if (!naPosicao || donos.has(chaveDeNome(naPosicao.nome))) return -1;
    return naPosicao.i;
  };
  const colunas = jogadores.map((j, n): ColunasDoJogador => {
    const c: ColunasDoJogador = {
      kills: listas.kills[n]?.i ?? -1,
      died: casar(listas.died, n),
      objetivo: casar(listas.objetivo, n),
      op: casar(listas.op, n),
      umContraX: casar(listas.umContraX, n),
    };
    for (const k of ['died', 'objetivo', 'op', 'umContraX'] as const) {
      const outro = listas[k].find((x) => x.i === c[k])?.nome;
      if (outro && !igual(outro, j.nome) && !j.apelidos.some((a) => igual(a, outro))) j.apelidos.push(outro);
    }
    if (c.died < 0) col.anotar('rounds', 'coluna-faltando', `${j.nome} Died`);
    if (c.objetivo < 0) col.anotar('rounds', 'coluna-faltando', `${j.nome} Objective`);
    if (c.umContraX < 0) col.anotar('rounds', 'coluna-faltando', `${j.nome} 1vX`);
    if (c.op < 0) col.anotar('rounds', 'coluna-opcional-faltando', `${j.nome} OP`);
    return c;
  });
  return { jogadores, colunas };
}

function procurarJogador(jogadores: Jogador[]): (nome: string) => number | null {
  const m = new Map<string, number>();
  jogadores.forEach((j, n) => j.apelidos.forEach((a) => m.set(chaveDeNome(a), n)));
  jogadores.forEach((j, n) => m.set(chaveDeNome(j.nome), n));
  return (nome) => m.get(chaveDeNome(nome)) ?? null;
}

/** Os jogadores pelos títulos da aba dos rounds: o nome do primeiro e quem é cada nome escrito numa célula. */
export function jogadoresDosTitulos(titulos: Linha): { primeiro: string; quem: (nome: string) => number | null } {
  const { jogadores } = acharJogadores(titulos, new Coletor());
  return { primeiro: jogadores[0]?.nome ?? '', quem: procurarJogador(jogadores) };
}

function lerRounds(tabela: Tabela, primeira: number, catalogo: Catalogo, col: Coletor): { jogadores: Jogador[]; rounds: Round[] } {
  const cab = acharCabecalho(tabela, TITULOS_ROUNDS, 5);
  if (!cab) {
    col.anotar('rounds', 'titulos-faltando', NOME_DA_ABA.rounds);
    return { jogadores: [], rounds: [] };
  }
  const { col: c, titulos } = cab;
  for (const k of ['adversario', 'numero', 'tier', 'mapa', 'bomb', 'lado', 'strat', 'wl', 'dia', 'duelo', 'duelista'] as const) {
    if (c[k] < 0) col.anotar('rounds', 'coluna-faltando', NOME_DA_COLUNA[k]);
  }
  if (c.url < 0) col.anotar('rounds', 'coluna-opcional-faltando', 'Round URL');
  const contagem = new Map<string, number>();
  for (const t of titulos.map(tituloNormal)) if (t) contagem.set(t, (contagem.get(t) ?? 0) + 1);
  for (const [t, n] of contagem) {
    if (n > 1) col.anotar('rounds', 'coluna-repetida', limpo(texto(titulos.find((x) => tituloNormal(x) === t)).replace(/\s+/g, ' ')));
  }

  const { jogadores, colunas } = acharJogadores(titulos, col);
  if (jogadores.length === 0) col.anotar('rounds', 'sem-jogadores');
  const quem = procurarJogador(jogadores);
  const bans = { nossos: [-1, -1, -1], deles: [-1, -1, -1] };
  titulos.forEach((t, i) => {
    // Os nossos levam o nome do time no título; os do adversário, "Enemy" ou "Inimigo".
    const m = /^ban([123])(.+)$/.exec(tituloNormal(t));
    if (m) bans[m[2] === 'enemy' || m[2] === 'inimigo' ? 'deles' : 'nossos'][Number(m[1]) - 1] = i;
  });

  const mapaCerto = padronizador(catalogo.map((m) => m.nome));
  const bombCerta = padronizador(catalogo.flatMap((m) => m.bombs));
  const rounds: Round[] = [];
  const de = (l: Linha, i: number): Celula => (i < 0 ? null : l[i]);
  const ban = (l: Linha, is: number[]): string[] => is.map((i) => limpo(de(l, i)).toLowerCase());

  for (let i = cab.em + 1; i < tabela.length; i++) {
    const l = tabela[i] ?? [];
    const linha = primeira + i;
    const time = nomeDoTime(de(l, c.adversario));
    const mapaCru = texto(de(l, c.mapa));
    const bombCrua = texto(de(l, c.bomb));
    const strat = limpo(de(l, c.strat));
    const wl = limpo(de(l, c.wl)).toUpperCase();
    const dueloTxt = limpo(de(l, c.duelo)).toUpperCase();
    const duelista = limpo(de(l, c.duelista));
    const ladoTxt = limpo(de(l, c.lado));
    const kills = colunas.map((x): number | '?' | null => {
      const v = de(l, x.kills);
      if (texto(v) === '') return null;
      return numero(v) ?? '?';
    });
    const mortes = colunas.map((x) => caixinha(de(l, x.died)));
    const objetivos = colunas.map((x) => caixinha(de(l, x.objetivo)));
    const umContraX = colunas.map((x) => caixinha(de(l, x.umContraX)));
    // Bloco em branco, só com o número do round e as caixinhas prontas, ou um valor solto: não é um round.
    const emBranco =
      time.adversario === '' && mapaCru === '' && bombCrua === '' && strat === '' && wl === '' && dueloTxt === '' &&
      duelista === '' && ladoTxt === '' && kills.every((k) => k === null) &&
      [mortes, objetivos, umContraX].every((v) => v.every((x) => x === 0));
    const sit = situacao(mapaCru);
    if (emBranco || (sit === 'normal' && umValorSo(l, c.numero))) continue;

    const mapa = mapaCerto(mapaCru);
    const bomb = bombCerta(bombCrua);
    const dia = lerDia(de(l, c.dia));
    const t = tier(de(l, c.tier));
    const jog = sit === 'normal' && duelista !== '' ? quem(duelista) : null;
    if (sit === 'fora-do-vod') col.anotar('rounds', 'fora-do-vod', '', linha);
    else if (sit === 'nao-jogado') col.anotar('rounds', 'nao-jogado', '', linha);
    else {
      if (mapaCru === '') col.anotar('rounds', 'sem-mapa', '', linha);
      else if (!mapa.conhecido) col.anotar('rounds', 'mapa-desconhecido', mapaCru, linha);
      if (bombCrua !== '' && bombCrua !== '?' && !bomb.conhecido && mapa.conhecido) {
        col.anotar('rounds', 'bomb-desconhecida', bombCrua, linha);
      }
      if (t === null && c.tier >= 0) col.anotar('rounds', 'sem-tier', '', linha);
      if (duelista !== '' && jog === null && jogadores.length > 0) col.anotar('rounds', 'jogador-desconhecido', duelista, linha);
      anotarDia(col, 'rounds', de(l, c.dia), dia, linha);
    }
    if (time.adversarioNaCelula !== undefined) col.anotar('rounds', 'nome-com-sobra', time.adversario, linha);

    rounds.push({
      linha,
      dia,
      ...time,
      tier: t,
      mapa: mapa.nome,
      situacao: sit,
      numero: numero(de(l, c.numero)),
      lado: lerLado(ladoTxt),
      bomb: bomb.nome,
      strat,
      resultado: lerResultado(wl),
      wl,
      duelo: dueloTxt === 'OPK' || dueloTxt === 'OPD' ? dueloTxt : null,
      duelista: jog,
      kills,
      mortes,
      objetivos,
      umContraX,
      operadores: colunas.map((x) => limpo(de(l, x.op))),
      bans: { nossos: ban(l, bans.nossos), deles: ban(l, bans.deles) },
      url: endereco(de(l, c.url)),
      destaque: limpo(de(l, c.destaque)).toUpperCase() === 'H',
    });
  }
  return { jogadores, rounds };
}

function endereco(c: Celula): string {
  return /https?:\/\/\S+/.exec(texto(c))?.[0] ?? '';
}

// ------------------------------------------------------------------ mapas (Homepage)

/** Os três bans começam no título e andam de 2 em 2 (entre eles há a coluna do ícone); sem os ícones, de 1 em 1. */
function colunasDosBans(titulos: Linha, desde: number): { nossos: number[]; deles: number[] } {
  const comTitulo: number[] = [];
  titulos.forEach((t, i) => {
    if (tituloNormal(t) !== '') comTitulo.push(i);
  });
  const depois = comTitulo.filter((i) => i > desde);
  const bloco = (n: number): number[] => {
    const ini = depois[n];
    const fim = depois[n + 1];
    if (ini === undefined || !/bans?$/.test(tituloNormal(titulos[ini]))) return [-1, -1, -1];
    const passo = fim !== undefined && fim - ini >= 5 ? 2 : 1;
    return [ini, ini + passo, ini + 2 * passo];
  };
  return { nossos: bloco(0), deles: bloco(1) };
}

function lerMapas(tabela: Tabela, primeira: number, catalogo: Catalogo, col: Coletor): MapaJogado[] {
  const cab = acharCabecalho(tabela, TITULOS_MAPAS, 5);
  if (!cab) {
    col.anotar('mapas', 'titulos-faltando', NOME_DA_ABA.mapas);
    return [];
  }
  const { col: c, titulos } = cab;
  for (const k of ['dia', 'adversario', 'tier', 'mapa', 'atk', 'def'] as const) {
    if (c[k] < 0) col.anotar('mapas', 'coluna-faltando', NOME_DA_COLUNA[k]);
  }
  for (const k of ['placar', 'link'] as const) {
    if (c[k] < 0) col.anotar('mapas', 'coluna-opcional-faltando', NOME_DA_COLUNA[k]);
  }
  const semBans = { nossos: [-1, -1, -1], deles: [-1, -1, -1] };
  const colAtk = c.atk >= 0 ? colunasDosBans(titulos, c.atk) : semBans;
  const colDef = c.def >= 0 ? colunasDosBans(titulos, c.def) : semBans;
  if (colAtk.nossos[0] === -1) col.anotar('mapas', 'coluna-opcional-faltando', 'BANS');

  const mapaCerto = padronizador(catalogo.map((m) => m.nome));
  const de = (l: Linha, i: number): Celula => (i < 0 ? null : l[i]);
  const bans = (l: Linha, x: { nossos: number[]; deles: number[] }): BansDaMetade => ({
    nossos: x.nossos.map((i) => limpo(de(l, i)).toLowerCase()),
    deles: x.deles.map((i) => limpo(de(l, i)).toLowerCase()),
  });

  const mapas: MapaJogado[] = [];
  for (let i = cab.em + 1; i < tabela.length; i++) {
    const l = tabela[i] ?? [];
    const linha = primeira + i;
    const time = nomeDoTime(de(l, c.adversario));
    const mapaCru = texto(de(l, c.mapa));
    const atk = lerPlacar(de(l, c.atk));
    const def = lerPlacar(de(l, c.def));
    if ((time.adversario === '' && mapaCru === '' && !atk && !def) || umValorSo(l)) continue;
    const mapa = mapaCerto(mapaCru);
    const dia = lerDia(de(l, c.dia));
    const t = tier(de(l, c.tier));
    const placarEscrito = limpo(de(l, c.placar));
    const escrito = lerPlacar(placarEscrito);
    const soma = atk && def ? { nos: atk.nos + def.nos, eles: atk.eles + def.eles } : null;
    const placarConfere = soma && escrito ? soma.nos === escrito.nos && soma.eles === escrito.eles : null;

    if (mapaCru !== '' && !mapa.conhecido) col.anotar('mapas', 'mapa-desconhecido', mapaCru, linha);
    if (t === null && c.tier >= 0) col.anotar('mapas', 'sem-tier', '', linha);
    if (!soma) col.anotar('mapas', 'sem-placar', '', linha);
    if (placarConfere === false) col.anotar('mapas', 'placar-nao-confere', '', linha);
    if (time.adversarioNaCelula !== undefined) col.anotar('mapas', 'nome-com-sobra', time.adversario, linha);
    anotarDia(col, 'mapas', de(l, c.dia), dia, linha);

    mapas.push({
      linha,
      dia,
      ...time,
      tier: t,
      mapa: mapa.nome,
      atk,
      def,
      resultado: soma ? (soma.nos > soma.eles ? 'W' : soma.nos < soma.eles ? 'L' : 'T') : null,
      placarEscrito,
      placarConfere,
      bansAtk: bans(l, colAtk),
      bansDef: bans(l, colDef),
      link: endereco(de(l, c.link)),
    });
  }
  return mapas;
}

// ------------------------------------------------------------------ eventos (Kill Timings)

const TIPOS: Record<string, TipoDeEvento> = {
  kill: 'kill',
  died: 'morte',
  morreu: 'morte',
  morte: 'morte',
  death: 'morte',
  plant: 'plant',
};

function chaveDoRound(dia: number | null, adversario: string, mapa: string, n: number | null): string {
  return `${dia}|${chaveDeNome(adversario)}|${chaveDeNome(mapa)}|${n}`;
}

function lerEventos(
  tabela: Tabela,
  primeira: number,
  catalogo: Catalogo,
  jogadores: Jogador[],
  rounds: Round[],
  col: Coletor,
): Evento[] {
  const cab = acharCabecalho(tabela, TITULOS_EVENTOS, 5);
  if (!cab) {
    col.anotar('eventos', 'titulos-faltando', NOME_DA_ABA.eventos);
    return [];
  }
  const c = cab.col;
  for (const k of ['dia', 'adversario', 'mapa', 'numero', 'lado', 'wl', 'bomb', 'jogador', 'tipo', 'relogio', 'posPlant'] as const) {
    if (c[k] < 0) col.anotar('eventos', 'coluna-faltando', NOME_DA_COLUNA[k]);
  }
  const quem = procurarJogador(jogadores);
  const mapaCerto = padronizador(catalogo.map((m) => m.nome));
  const bombCerta = padronizador(catalogo.flatMap((m) => m.bombs));

  // O round de cada evento: pelo link do round; sem link, por dia + adversário + mapa + número.
  const porUrl = new Map<string, number>();
  const porChave = new Map<string, number[]>();
  rounds.forEach((r, i) => {
    if (r.url !== '') porUrl.set(r.url, porUrl.has(r.url) ? -1 : i);
    const k = chaveDoRound(r.dia, r.adversario, r.mapa, r.numero);
    const lista = porChave.get(k);
    if (lista) lista.push(i);
    else porChave.set(k, [i]);
  });
  const acharRound = (e: Omit<Evento, 'round'>): number | null => {
    const lista = porChave.get(chaveDoRound(e.dia, e.adversario, e.mapa, e.numero)) ?? [];
    const u = e.url === '' ? undefined : porUrl.get(e.url);
    if (u !== undefined && u >= 0 && (lista.length === 0 || lista.includes(u))) return u;
    if (lista.length === 1) return lista[0] ?? null;
    // Mesmo time e mesmo mapa duas vezes no dia: só serve se o lado e o resultado apontarem para um só.
    const iguais = lista.filter((i) => rounds[i]?.lado === e.lado && rounds[i]?.resultado === e.resultado);
    return iguais.length === 1 ? (iguais[0] ?? null) : null;
  };

  const de = (l: Linha, i: number): Celula => (i < 0 ? null : l[i]);
  const eventos: Evento[] = [];
  for (let i = cab.em + 1; i < tabela.length; i++) {
    const l = tabela[i] ?? [];
    const linha = primeira + i;
    const tipoTxt = limpo(de(l, c.tipo));
    if (tipoTxt === '') continue;
    const tipo = TIPOS[tipoTxt.toLowerCase()];
    if (!tipo) {
      col.anotar('eventos', 'evento-desconhecido', tipoTxt, linha);
      continue;
    }
    const nome = limpo(de(l, c.jogador));
    const jogador = quem(nome);
    if (jogador === null && nome !== '' && nome !== '?' && nome.toLowerCase() !== 'enemy' && jogadores.length > 0) {
      col.anotar('eventos', 'jogador-desconhecido', nome, linha);
    }
    const hora = (v: Celula, maximo: number): number | null => {
      const s = lerRelogio(v);
      const t = limpo(v);
      if (t !== '' && t !== '?' && (s === null || s > maximo)) col.anotar('eventos', 'relogio-ilegivel', '', linha);
      return s !== null && s <= maximo ? s : null;
    };
    const dia = lerDia(de(l, c.dia));
    anotarDia(col, 'eventos', de(l, c.dia), dia, linha);
    const e: Omit<Evento, 'round'> = {
      linha,
      dia,
      adversario: limpo(de(l, c.adversario)),
      mapa: mapaCerto(texto(de(l, c.mapa))).nome,
      numero: numero(de(l, c.numero)),
      lado: lerLado(de(l, c.lado)),
      resultado: lerResultado(limpo(de(l, c.wl)).toUpperCase()),
      bomb: bombCerta(texto(de(l, c.bomb))).nome,
      jogador,
      quem: nome,
      tipo,
      relogio: hora(de(l, c.relogio), 180),
      posPlant: hora(de(l, c.posPlant), 180),
      url: endereco(de(l, c.url)),
    };
    const round = acharRound(e);
    if (round === null) col.anotar('eventos', 'evento-sem-round', '', linha);
    eventos.push({ ...e, round });
  }
  return eventos;
}

// ------------------------------------------------------------------ tudo junto

/**
 * Lê as abas da planilha. As chaves podem ser os nomes das abas ("Dados das Taticas" ou "Round Data",
 * "(Scrim) Homepage", "Kill Timings") ou "rounds", "mapas" e "eventos". Aba que não é nenhuma delas é ignorada.
 */
export function lerPlanilha(abas: Readonly<Record<string, AbaRecebida>>, catalogo: Catalogo = CATALOGO): Dados {
  const col = new Coletor();
  const achadas: Partial<Record<NomeDaAba, { linhas: Tabela; primeira: number }>> = {};
  for (const [nome, aba] of Object.entries(abas)) {
    const qual = qualAba(nome);
    if (!qual || achadas[qual]) continue;
    achadas[qual] = 'linhas' in aba ? { linhas: aba.linhas, primeira: aba.primeiraLinha } : { linhas: aba, primeira: 1 };
  }
  for (const qual of ['rounds', 'mapas', 'eventos'] as const) {
    if (!achadas[qual]) col.anotar(qual, 'aba-faltando', NOME_DA_ABA[qual]);
  }
  const { jogadores, rounds } = achadas.rounds
    ? lerRounds(achadas.rounds.linhas, achadas.rounds.primeira, catalogo, col)
    : { jogadores: [], rounds: [] };
  const mapas = achadas.mapas ? lerMapas(achadas.mapas.linhas, achadas.mapas.primeira, catalogo, col) : [];
  const eventos = achadas.eventos
    ? lerEventos(achadas.eventos.linhas, achadas.eventos.primeira, catalogo, jogadores, rounds, col)
    : [];
  return { versao: 1, jogadores, rounds, mapas, eventos, avisos: col.prontos() };
}
