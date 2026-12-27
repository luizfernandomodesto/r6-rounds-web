/**
 * O que cada tipo de conta vê: as telas do site e os quadrados de cada uma, com o que cada quadrado usa da planilha.
 *
 * O administrador esconde uma tela inteira ou só um quadrado, para Player e para Staff separados. O servidor guarda o que está
 * ESCONDIDO: tela ou quadrado novo nasce à vista, a não ser que a tela dele esteja escondida.
 *
 * Esconder na tela não basta. O servidor tira dos dados o que nenhum quadrado à vista usa (shared/corte.ts), então a lista de
 * "partes" de cada quadrado tem que estar completa: se faltar, o quadrado aparece vazio para quem não é administrador.
 */

/** Pedaços da planilha que podem ir ou não ir. "rounds" e "scrims" são a base (data, adversário, mapa, lado, resultado). */
export const PARTES = [
  'scrims',
  'scrims.bans',
  'scrims.video',
  'rounds',
  'rounds.strat',
  'rounds.duelo', // OPK ou OPD, sem dizer de quem
  'rounds.duelista',
  'rounds.kills', // kills e mortes de cada jogador
  'rounds.objetivos',
  'rounds.umContraX',
  'rounds.operadores',
  'rounds.bans',
  'rounds.video',
  'rounds.tudo', // a aba inteira, com o que o site não conhece
  'eventos', // o link de cada linha vai com um vídeo inventado, a não ser que 'rounds.video' vá junto
  'eventos.tudo',
  // parte nova entra sempre no fim: a versão de um corte sai da posição de cada uma
  'rounds.temDuelista', // no lugar do nome, um só para todos: dá para somar os duelos do time sem dizer de quem são
  'eventos.oponente',
] as const;
export type Parte = (typeof PARTES)[number];

/** Cada quadrado do site: "tela.quadrado", na ordem em que aparecem. */
export const QUADRADOS = {
  'inicio.mapas': [],
  'inicio.lados': [],
  // os mapas com um lado ou um bomb abaixo de 50%: mostra o winrate de cada lado
  'inicio.fracos': ['rounds'],
  'inicio.tempo': [],
  'inicio.opens': ['rounds', 'rounds.duelo'],
  // as strats abaixo de 50%
  'inicio.strats': ['rounds', 'rounds.strat'],
  // estes dois não vêm da planilha: os goals que a conta vê e a agenda do time (shared/goals.ts e shared/agenda.ts)
  'inicio.goals': [],
  'inicio.agenda': [],

  'mapas.winrate': [],
  'mapas.numeros': ['rounds', 'rounds.duelo'],
  'mapas.duelos': ['rounds', 'rounds.duelo'],
  'mapas.ranking': [],
  'mapas.rankingOpk': ['rounds', 'rounds.duelo'],
  'mapas.bombs': ['rounds'],
  'mapas.bombsJogadores': ['rounds', 'rounds.duelo', 'rounds.duelista', 'rounds.kills', 'rounds.objetivos', 'rounds.umContraX'],
  'mapas.tempo': [],
  'mapas.bans': ['scrims.bans'],
  'mapas.perdidos': ['rounds', 'rounds.video'],
  'mapas.operadores': ['rounds', 'rounds.operadores', 'rounds.duelo', 'rounds.duelista', 'rounds.kills'],

  // os mesmos quadrados da tela de um mapa, com os mapas juntos
  'geral.winrate': [],
  'geral.numeros': ['rounds', 'rounds.duelo'],
  'geral.duelos': ['rounds', 'rounds.duelo'],
  'geral.ranking': [],
  'geral.rankingOpk': ['rounds', 'rounds.duelo'],
  'geral.bombs': ['rounds'],
  'geral.bombsJogadores': ['rounds', 'rounds.duelo', 'rounds.duelista', 'rounds.kills', 'rounds.objetivos', 'rounds.umContraX'],
  'geral.tempo': [],
  'geral.bans': ['scrims.bans'],
  'geral.perdidos': ['rounds', 'rounds.video'],
  'geral.operadores': ['rounds', 'rounds.operadores', 'rounds.duelo', 'rounds.duelista', 'rounds.kills'],

  'strats.destaques': ['rounds', 'rounds.strat', 'rounds.duelo', 'rounds.temDuelista'],
  'strats.lista': ['rounds', 'rounds.strat', 'rounds.duelo', 'rounds.temDuelista'],
  // a setinha que abre cada strat, nas melhores e piores e na lista; o que há dentro são os dois de baixo
  'strats.abrir': [],
  'strats.jogadores': ['rounds', 'rounds.strat', 'rounds.duelo', 'rounds.duelista', 'rounds.kills', 'rounds.objetivos', 'rounds.umContraX'],
  'strats.rounds': ['rounds', 'rounds.strat', 'rounds.video'],
  // o botão que leva a Rounds com o filtro da strat: só aparece para quem vê a lista de lá
  'strats.irParaRounds': [],

  'jogadores.resumo': ['rounds', 'rounds.duelo', 'rounds.duelista', 'rounds.kills', 'rounds.operadores', 'eventos'],
  'jogadores.comparado': ['rounds', 'rounds.duelo', 'rounds.duelista', 'rounds.kills'],
  'jogadores.tempo': ['rounds', 'rounds.kills'],
  'jogadores.aberturas': ['rounds', 'rounds.duelo', 'rounds.duelista'],
  'jogadores.mapaDeDuelos': ['rounds', 'rounds.duelo', 'rounds.duelista', 'rounds.kills', 'rounds.video', 'eventos', 'eventos.oponente'],
  'jogadores.operadores': ['rounds', 'rounds.operadores', 'rounds.duelo', 'rounds.duelista', 'rounds.kills'],
  'jogadores.porMapa': ['rounds', 'rounds.kills'],
  'jogadores.relogio': ['rounds', 'eventos'],
  'jogadores.ganhos': ['rounds', 'rounds.kills'],
  'jogadores.situacao': ['rounds', 'rounds.kills', 'eventos'],
  // o operador mais usado aparece nela só para quem já recebe os operadores por outro quadrado
  'jogadores.todos': ['rounds', 'rounds.duelo', 'rounds.duelista', 'rounds.kills', 'rounds.objetivos', 'rounds.umContraX'],
  'jogadores.duelosDoTime': ['rounds', 'rounds.duelo', 'rounds.temDuelista'],
  'jogadores.opkDeCada': ['rounds', 'rounds.duelo', 'rounds.duelista'],
  'jogadores.opdDeCada': ['rounds', 'rounds.duelo', 'rounds.duelista'],
  'jogadores.ultimoVivo': ['rounds', 'rounds.kills', 'eventos'],

  'vods.lista': ['scrims.bans', 'scrims.video'],

  'rounds.numeros': ['rounds', 'rounds.duelo'],
  'rounds.lista': ['rounds', 'rounds.strat', 'rounds.duelo', 'rounds.duelista', 'rounds.video'],
  // a setinha ao lado do nome da strat (na lista, no round aberto e na tabela completa), que mostra só os rounds dela
  'rounds.setaDaStrat': [],

  'duelos.numeros': ['rounds', 'rounds.duelo', 'rounds.duelista', 'rounds.kills', 'rounds.operadores', 'eventos'],
  'duelos.lista': ['rounds', 'rounds.duelo', 'rounds.duelista', 'rounds.kills', 'rounds.operadores', 'rounds.video', 'eventos', 'eventos.oponente'],

  'round.destaque': ['rounds', 'rounds.strat', 'rounds.duelo', 'rounds.duelista', 'rounds.video'],
  'round.linhaDoTempo': ['rounds', 'rounds.duelo', 'rounds.duelista', 'rounds.kills', 'rounds.video', 'eventos', 'eventos.oponente'],
  'round.dados': ['rounds', 'rounds.kills', 'rounds.objetivos', 'rounds.umContraX', 'rounds.operadores', 'rounds.bans'],

  'tabela.tracker': ['rounds', 'rounds.strat', 'rounds.video'],
  'tabela.rounds': ['rounds', 'rounds.video', 'rounds.tudo'],
  'tabela.eventos': ['rounds', 'rounds.video', 'eventos', 'eventos.tudo'],

  // não vêm da planilha: o servidor manda só os goals que a conta vê (shared/goals.ts)
  'goals.time': [],
  'goals.jogadores': [],
  // os goals dos outros jogadores; escondido, cada conta vê só os do jogador ligado a ela
  'goals.outros': [],
} as const satisfies Record<string, readonly Parte[]>;
export type Quadrado = keyof typeof QUADRADOS;
type TelaDe<Q extends string> = Q extends `${infer T}.${string}` ? T : never;
export type Tela = TelaDe<Quadrado>;
/** O que se esconde: uma tela inteira ou um quadrado. */
export type Item = Tela | Quadrado;

/** Quadrado que fica dentro de outro: some junto com ele. O que fica dentro de mais de um some quando nenhum deles está à vista. */
export const DENTRO_DE: Partial<Record<Quadrado, readonly Quadrado[]>> = {
  'inicio.fracos': ['inicio.lados'],
  'mapas.rankingOpk': ['mapas.ranking'],
  'geral.rankingOpk': ['geral.ranking'],
  'mapas.bombsJogadores': ['mapas.bombs'],
  'geral.bombsJogadores': ['geral.bombs'],
  'strats.abrir': ['strats.destaques', 'strats.lista'],
  'strats.jogadores': ['strats.abrir'],
  'strats.rounds': ['strats.abrir'],
  'strats.irParaRounds': ['strats.abrir'],
  'rounds.setaDaStrat': ['rounds.lista'],
  'goals.outros': ['goals.jogadores'],
};

/** Quadrado que mostra o que é de outra tela: some com ela. */
const PEDE: Partial<Record<Quadrado, Tela>> = { 'inicio.goals': 'goals', 'inicio.strats': 'strats', 'inicio.fracos': 'mapas' };

const TODOS = Object.keys(QUADRADOS) as Quadrado[];
export const telaDo = (q: Quadrado): Tela => q.slice(0, q.indexOf('.')) as Tela;
/** As telas na ordem do menu, cada uma com os quadrados dela. */
export const TELAS: ReadonlyMap<Tela, readonly Quadrado[]> = TODOS.reduce((m, q) => m.set(telaDo(q), [...(m.get(telaDo(q)) ?? []), q]), new Map<Tela, Quadrado[]>());

export const ehItem = (texto: string): texto is Item => Object.hasOwn(QUADRADOS, texto) || TELAS.has(texto as Tela);

/** O quadrado aparece se nem ele, nem os de fora, nem a tela (nem a que ele pede) estão escondidos; a tela, se sobra algum quadrado nela. */
export function estaAVista(escondidos: ReadonlySet<string>, item: Item): boolean {
  const solto = (q: Quadrado): boolean => !escondidos.has(q) && (DENTRO_DE[q]?.some(solto) ?? true) && (!PEDE[q] || estaAVista(escondidos, PEDE[q]));
  const quadrados = TELAS.get(item as Tela);
  if (quadrados) return !escondidos.has(item) && quadrados.some(solto);
  return !escondidos.has(telaDo(item as Quadrado)) && solto(item as Quadrado);
}

/** O que fica escondido depois de esconder ou mostrar um item. Mostrar uma tela que está com todos os quadrados escondidos mostra todos. */
export function comMudanca(escondidos: ReadonlySet<Item>, item: Item, esconder: boolean): Set<Item> {
  const depois = new Set(escondidos);
  if (esconder) return depois.add(item);
  depois.delete(item);
  const quadrados = TELAS.get(item as Tela);
  if (quadrados && !estaAVista(depois, item)) for (const q of quadrados) depois.delete(q);
  return depois;
}

/** Não usa nada da planilha, nem os filtros. */
const semPlanilha = (q: Quadrado): boolean => telaDo(q) === 'goals' || q === 'inicio.goals' || q === 'inicio.agenda';

/** Tudo o que os quadrados à vista usam. Vazio = nada da planilha à vista. */
export function partesAVista(escondidos: ReadonlySet<string>): Set<Parte> {
  const partes = new Set<Parte>();
  for (const q of TODOS) {
    if (!estaAVista(escondidos, q)) continue;
    // os filtros (período, adversário, mapa) saem da lista de scrims
    if (!semPlanilha(q)) partes.add('scrims');
    for (const p of QUADRADOS[q]) partes.add(p);
  }
  return partes;
}

const DE_JOGADOR: ReadonlySet<Parte> = new Set(['rounds.duelista', 'rounds.kills', 'rounds.objetivos', 'rounds.umContraX', 'rounds.tudo', 'eventos', 'eventos.tudo']);
/** Mostra algo de cada jogador: kills, mortes, primeiro duelo, objetivo ou o que se pede a ele nos goals. */
export const temDadosDeJogador = (q: Quadrado): boolean => q === 'inicio.goals' || q === 'goals.jogadores' || q === 'goals.outros' || (QUADRADOS[q] as readonly Parte[]).some((p) => DE_JOGADOR.has(p));
