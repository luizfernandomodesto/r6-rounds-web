/**
 * Uma fonte de partidas INVENTADA: as mesmas páginas, com a mesma estrutura das de verdade (os pedaços de `__next_f`, os elementos adiados
 * "$L1e", um texto comprido no meio), e times, campeonatos, jogadores e números que não existem. Serve aos testes do coletor e ao banco
 * local. Nada aqui foi tirado da fonte de verdade: só os nomes dos mapas, que são os do jogo.
 */
import type { JogadorDaPartida, NumerosDoTime, Partida } from '../shared/partidas.ts';

const CAMPEONATOS = ['Liga Banana 2031 Stage 1', 'Liga Banana 2031 Stage 2', 'Copa Abacate 2031'];
/** A liga de cada campeonato, no jeito do índice: só um campeonato de cada liga é citado. */
const LIGAS = [{ name: 'Liga Das Frutas', logo_key: 'Liga Banana 2031 Stage 1', season: 2031 }, { name: 'Copa Abacate', logo_key: 'Copa Abacate 2031', season: 2031 }, { name: 'Sem Partida', logo_key: 'Torneio Kiwi 2030', season: 2030 }];
const TIMES = ['Capivaras', 'Araras FC', 'Os Pandas', 'Jacare Team', 'Lobo Guara', 'Tamandua BR'];
const MAPAS = ['Bank', 'Border', 'Chalet', 'Clubhouse', 'Consulate', 'Fortress', 'Kafe', 'Nighthaven Labs', 'Lair'];
const APELIDOS = ['Pipoca', 'Trovao', 'Zebrinha', 'Marmota', 'Cometa', 'Quindim', 'Cocada', 'Pamonha', 'Curau', 'Beiju', 'Paçoca', 'xX_Jiló_Xx', 'Cuscuz.', 'TAPIOCA', 'mandioca'];

export interface FonteInventada {
  /** Mexer aqui muda o que as páginas dizem. */
  partidas: Partida[];
  /** O que fica de fora do índice, mas a fonte ainda conta no total: a lista veio cortada. */
  escondidas: number;
  /** A imagem de cada time, na própria fonte. Quem não está aqui não tem logo na página. */
  logos: Record<string, string>;
  /** Troca a resposta de um endereço: um HTML, um código de erro ou uma Response pronta. */
  trocas: Map<string, string | number | (() => Response)>;
  /** Os endereços pedidos, na ordem. */
  pedidos: { caminho: string; cabecalhos: Headers }[];
  buscar: typeof fetch;
}

/** Três desenhos que não são de ninguém; os outros times ficam com as iniciais. Um é branco: só se vê em fundo escuro. */
const desenho = (dentro: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${dentro}</svg>`;
const IMAGENS: Readonly<Record<string, string>> = {
  '/imagens/times/Capivaras.svg': desenho('<circle cx="20" cy="20" r="18" fill="#c98b3c"/><circle cx="13" cy="17" r="3" fill="#222"/><circle cx="27" cy="17" r="3" fill="#222"/>'),
  '/imagens/times/araras_fc.svg': desenho('<path d="M4 36 20 4l16 32z" fill="#fff"/>'),
  '/imagens/times/Pandas.svg': desenho('<rect x="3" y="3" width="34" height="34" rx="8" fill="#3aa56b"/><rect x="12" y="12" width="16" height="16" fill="#fff"/>'),
};
const LOGOS: Readonly<Record<string, string>> = { Capivaras: '/imagens/times/Capivaras.svg', 'Araras FC': '/imagens/times/araras_fc.svg', 'Os Pandas': '/imagens/times/Pandas.svg' };

const idDe = (n: number): string => `${(0xa0000000 + n).toString(16)}-0000-4000-8000-${String(n).padStart(12, '0')}`;

export function inventarFonte({ quantas = 12, ate = new Date(Date.UTC(2031, 4, 20)) }: { quantas?: number; ate?: Date } = {}): FonteInventada {
  const partidas = Array.from({ length: quantas }, (_, i) => inventarPartida(i, new Date(ate.getTime() - i * 3 * 24 * 60 * 60 * 1000)));
  const fonte: FonteInventada = {
    partidas, escondidas: 0, logos: { ...LOGOS }, trocas: new Map(), pedidos: [],
    buscar: (alvo, init) => {
      const caminho = new URL(alvo instanceof Request ? alvo.url : String(alvo)).pathname;
      fonte.pedidos.push({ caminho, cabecalhos: new Headers(init?.headers) });
      const troca = fonte.trocas.get(caminho);
      if (typeof troca === 'function') return Promise.resolve(troca());
      if (typeof troca === 'number') return Promise.resolve(new Response('erro', { status: troca }));
      if (troca === undefined && caminho in IMAGENS) {
        const etag = `"${caminho.length}-1"`;
        if (new Headers(init?.headers).get('If-None-Match') === etag) return Promise.resolve(new Response(null, { status: 304 }));
        return Promise.resolve(new Response(IMAGENS[caminho], { headers: { 'Content-Type': 'image/svg+xml', ETag: etag } }));
      }
      const html = troca ?? paginaDe(fonte, caminho);
      return Promise.resolve(html === null ? new Response('nada', { status: 404 }) : new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
    },
  };
  return fonte;
}

function inventarPartida(i: number, dia: Date): Partida {
  const time1 = TIMES[i % TIMES.length]!;
  const time2 = TIMES[(i + 1 + (i % 3)) % TIMES.length]!;
  const formato = i % 3 === 2 ? 1 : 3;
  const quais = [0, 1, 2].map((k) => MAPAS[(i + k * 2) % MAPAS.length]!).slice(0, formato === 1 ? 1 : 2 + (i % 2));
  const ganha = (k: number): boolean => k !== 1 || quais.length === 2;
  const mapas = quais.map((nome, k) => (ganha(k) ? { nome, placar1: 7, placar2: (i + k) % 6 } : { nome, placar1: (i + k) % 6, placar2: 7 }));
  const restantes = MAPAS.filter((m) => !quais.includes(m));
  const veto: Partida['veto'] = [
    ...restantes.map((mapa, k) => ({ passo: k + 1, time: (1 + (k % 2)) as 1 | 2, acao: 'removeu' as const, mapa })),
    ...quais.map((mapa, k) => {
      const passo = restantes.length + k + 1;
      return k === quais.length - 1 ? { passo, time: null, acao: 'restou' as const, mapa } : { passo, time: (1 + (k % 2)) as 1 | 2, acao: 'escolheu' as const, mapa };
    }),
  ];
  const jogadores = ([1, 2] as const).flatMap((time) => Array.from({ length: 5 }, (_, k): JogadorDaPartida => {
    const n = i * 7 + k * 5 + time * 3;
    return {
      time, apelido: APELIDOS[(TIMES.indexOf(time === 1 ? time1 : time2) * 4 + k) % APELIDOS.length]!, rating: 0.6 + (n % 90) / 100, kills: 8 + (n % 30), deaths: 9 + (n % 22), opk: n % 6, opd: (n + 2) % 6,
      clutches: n % 3, plants: n % 4, hs: 30 + (n % 50), kost: 45 + (n % 40) + 0.5, trades: n % 7, vivo: 90 + (n % 60) + 0.1,
    };
  }));
  const numeros = ([1, 2] as const).map((time): NumerosDoTime => ({ time, plants: 40 + ((i * 7 + time) % 50), retake: (i * 11 + time * 9) % 60, com5v4: 55 + ((i * 3 + time) % 40), com4v5: (i * 5 + time * 4) % 45 }));
  for (const j of jogadores) j.rating = Math.round(j.rating! * 100) / 100;
  return {
    id: idDe(i), campeonato: CAMPEONATOS[i % CAMPEONATOS.length]!, fase: i % 4 === 3 ? null : i % 2 ? 'Playoffs' : `Playday ${1 + i}`, dia: dia.toISOString().slice(0, 10), formato, ordem: 1 + (i % 4),
    time1, time2, placar1: formato === 1 ? mapas[0]!.placar1 : mapas.filter((m) => m.placar1 > m.placar2).length, placar2: formato === 1 ? mapas[0]!.placar2 : mapas.filter((m) => m.placar2 > m.placar1).length,
    mapas, veto, numeros, jogadores,
  };
}

// ---------------------------------------------------------------- as páginas

type E = unknown;
const el = (tipo: string, filhos: E, { chave = null, ...props }: { chave?: string | null } & Record<string, unknown> = {}): E => ['$', tipo, chave, { className: 'x1a2b3', ...props, children: filhos }];
const div = (filhos: E, chave: string | null = null): E => el('div', filhos, { chave });
const span = (filhos: E): E => el('span', filhos);

/** Junta tudo como o Next.js manda: uma linha por pedaço, em vários `push`, que cortam o texto em qualquer lugar. */
function montarHtml(linhas: readonly string[], titulo: string): string {
  const texto = linhas.join('\n') + '\n';
  const pushes: string[] = [];
  for (let i = 0; i < texto.length; i += 997) pushes.push(`<script nonce="n">self.__next_f.push([1,${JSON.stringify(texto.slice(i, i + 997)).replaceAll('<', '\\u003c')}])</script>`);
  return `<!DOCTYPE html><html lang="en"><head><title>${titulo}</title></head><body><div class="x1a2b3">carregando</div><script>(self.__next_f=self.__next_f||[]).push([0])</script>${pushes.join('')}</body></html>`;
}

/** As linhas de uma página: a raiz, o que fica adiado nela e o que toda página leva (código, um texto comprido). */
function pagina(titulo: string, raiz: (adiar: (e: E) => string) => E): string {
  const adiadas: string[] = [];
  const adiar = (e: E): string => {
    const nome = (0x20 + adiadas.length).toString(16);
    adiadas.push(`${nome}:${JSON.stringify(e)}`);
    return `$L${nome}`;
  };
  const corpo = raiz(adiar);
  const comprido = 'Página inventada.\nCom acento, e uma linha que parece outra:\n2a:{"nada":1}';
  return montarHtml(
    [
      '1:"$Sreact.fragment"',
      '4:I[39756,["/_next/static/chunks/a.js"],"default"]',
      ':HL["/_next/static/chunks/b.css","style"]',
      `0:${JSON.stringify({ P: null, c: ['', 'en'], f: [[['', { children: ['locale', {}] }, '$undefined', 16], [el('$1', [['$', '$L4', null, { cor: '$undefined' }], '$L6'], { chave: 'c' })]]] })}`,
      `7:T${new TextEncoder().encode(comprido).length.toString(16)},${comprido}6:${JSON.stringify([['$', 'script', null, { type: 'application/ld+json' }], corpo])}`,
      ...adiadas,
      'e:null',
    ],
    titulo,
  );
}

function paginaDe(fonte: FonteInventada, caminho: string): string | null {
  const { partidas } = fonte;
  const comHora = (dia: string): string => `${dia}T12:00:00+00:00`;
  if (caminho === '/en') {
    const matches = partidas.map((p) => ({ id: p.id, tournament: p.campeonato, team1: p.time1, team2: p.time2, score1: p.placar1, score2: p.placar2, format: p.formato, date: comHora(p.dia), featured: false, match_order: p.ordem }));
    // a página tem outras listas com o mesmo nome, pequenas: o histórico de cada confronto
    const historico = { matches: matches.slice(0, 2).map(({ date, team1, team2, score1, score2 }) => ({ date, team1, team2, score1, score2 })) };
    const upcomingMatches = [{ id: idDe(9999), tournament: CAMPEONATOS[0], team1: TIMES[0], team2: TIMES[1], match_date: '2031-12-01' }];
    return pagina('Inicial', () => ['$', '$L4', null, { historico, data: { matches, upcomingMatches, leagues: LIGAS, stats: { totalMatches: partidas.length + fonte.escondidas, topKills: { name: 'Pipoca', kills: 99 } } } }]);
  }
  if (caminho === '/en/stats') {
    const allMatches = partidas.map((p) => ({ id: p.id, tournament: p.campeonato, date: comHora(p.dia), team1: p.time1, team2: p.time2, score1: p.placar1, score2: p.placar2 }));
    const rawMapData = partidas.flatMap((p) => p.mapas.map((m) => ({ match_id: p.id, map_name: m.nome, score1: m.placar1, score2: m.placar2 })));
    const rawBanData = partidas.flatMap((p) => p.veto.filter((v) => v.acao === 'removeu').map((v) => ({ match_id: p.id, team: v.time === 1 ? p.time1 : p.time2, action: 'removeu', map: v.mapa, step: v.passo })));
    return pagina('Números', () => ['$', '$L4', null, { mapData: { allMatches, rawMapData, rawBanData } }]);
  }
  const partida = partidas.find((p) => caminho === `/en/match/${p.id}`);
  return partida ? paginaDaPartida(partida, fonte.logos) : null;
}

/** `null` no placar de um mapa = a página traz só os pedaços por lado e o traço, sem o número. */
export function paginaDaPartida(p: Partida, logos: FonteInventada['logos'] = {}): string {
  const time = (n: 1 | 2): string => (n === 1 ? p.time1 : p.time2);
  return pagina(`${p.time1} ${p.placar1}-${p.placar2} ${p.time2}`, (adiar) => {
    const mapas = p.mapas.map((m, i) => {
      const e = div([div([span(0), span(0), span('—'), m.placar1 !== null && span(m.placar1)]), div(span(m.nome)), div([m.placar2 !== null && span(m.placar2), span('—'), span(0), span(0)])], idDe(5000 + i));
      return i === 0 ? e : adiar(e);
    });
    const veto = p.veto.map((v) => {
      const e = div([span([v.passo, '.']), ...(v.time === null ? [span('Restou'), span('→')] : [span(time(v.time)), span(v.acao)]), span(v.mapa)], String(v.passo));
      return v.passo < 3 ? e : adiar(e);
    });
    const titulos = ['Jogador', 'Rating', 'KD', 'Entry', 'Clutches', 'Plants', 'HS%', 'KOST', 'Trade', 'Alive'];
    const conta = (a: number | null, b: number | null): E => (a === null || b === null ? '-' : [a, '-', b, ' (', a >= b ? '+' : '', a - b, ')']);
    const quadro = (n: 1 | 2): E => {
      const linhas = p.jogadores.filter((j) => j.time === n).map((j, i) => {
        const celulas = [
          j.apelido, j.rating === null ? '-' : span(j.rating.toFixed(2)), conta(j.kills, j.deaths), conta(j.opk, j.opd), j.clutches ?? '-', j.plants ?? '-', j.hs === null ? '-' : [j.hs, '%'],
          j.kost === null ? '-' : [j.kost, '%'], j.trades === null ? '-' : [j.trades, ' (', 0, ')'], [div(div(null)), j.vivo === null ? '-' : span([j.vivo, 's'])],
        ];
        const e = div(celulas.map((c) => div(c)), String(i));
        return i === 0 ? e : adiar(e);
      });
      return adiar(div([div(span(time(n))), div([div(titulos.map((t) => div(t, t))), linhas])], time(n)));
    };
    const doTime = (n: NumerosDoTime): [string, number | null][] => [['Plants', n.plants], ['Retake', n.retake], ['5v4 Conv.', n.com5v4], ['4v5 Conv.', n.com4v5]];
    const resumo = p.numeros.map((n) => div([div(span(time(n.time))), div(doTime(n).map(([t, v]) => div([div(t), div(v === null ? '-' : `${v}%`)], t)))], time(n.time)));
    const logo = (nome: string): E => (Object.hasOwn(logos, nome) ? ['$', '$L4', null, { src: logos[nome], alt: nome, width: 44, height: 44 }] : span(nome.slice(0, 2)));
    const cabeca = div(span([span(null), p.campeonato, p.fase === null ? '' : ` · ${p.fase}`]));
    const placar = div([div([logo(p.time1), span(p.time1)]), div([span(p.placar1), span(':'), span(p.placar2)]), div([span(p.time2), logo(p.time2)])]);
    return el('main', [
      cabeca, placar, div(mapas), adiar(div([span('Últimas partidas'), div([0, 1].map((i) => el('span', i ? 'W' : 'L', { chave: String(i) })))])),
      div([...resumo, p.veto.length > 0 && div([div(span('Map Veto')), ...veto])]),
      div([span('Jogadores'), div(null)]), ...(p.jogadores.length > 0 ? [quadro(1), quadro(2)] : []),
      div([0, 1].map((i) => div([div(null), div([el('p', 'Mais kills'), el('p', 'Pipoca')]), el('p', 99)], String(i)))),
    ]);
  });
}
