import type { Tela } from '../../../shared/visao';

/** Os endereços do site. Os sete destinos do menu e as telas que ficam dentro deles. */
export const CAMINHOS = {
  inicio: '/',
  vods: '/vods',
  mapas: '/maps',
  todosOsMapas: '/maps/all',
  strats: '/strats',
  jogadores: '/players',
  rounds: '/rounds',
  duelos: '/rounds/duels',
  round: '/rounds/round',
  tabelaDeRounds: '/rounds/table',
  goals: '/goals',
  pessoas: '/people',
  visao: '/visibility',
  conta: '/account',
  entrar: '/entrar',
  criarConta: '/criar-conta',
  novaSenha: '/nova-senha',
  instalar: '/instalar',
} as const;

export type Destino = 'inicio' | 'mapas' | 'strats' | 'jogadores' | 'vods' | 'rounds' | 'goals';

/** O endereço de cada tela que o administrador pode esconder (shared/visao.ts). */
export const CAMINHO_DA_TELA: Record<Tela, string> = {
  inicio: CAMINHOS.inicio,
  vods: CAMINHOS.vods,
  mapas: CAMINHOS.mapas,
  geral: CAMINHOS.todosOsMapas,
  strats: CAMINHOS.strats,
  jogadores: CAMINHOS.jogadores,
  rounds: CAMINHOS.rounds,
  duelos: CAMINHOS.duelos,
  round: CAMINHOS.round,
  tabela: CAMINHOS.tabelaDeRounds,
  goals: CAMINHOS.goals,
};

/**
 * Na ordem do menu: primeiro os números (mapas, strats, jogadores), depois as listas (VODs e rounds) e, no fim, os goals. O nome
 * (chave em textos/comum) e as telas de cada destino: o menu leva à primeira que a pessoa pode ver.
 */
export const DESTINOS: readonly { id: Destino; telas: readonly Tela[] }[] = [
  { id: 'inicio', telas: ['inicio'] },
  { id: 'mapas', telas: ['geral', 'mapas'] },
  { id: 'strats', telas: ['strats'] },
  { id: 'jogadores', telas: ['jogadores'] },
  { id: 'vods', telas: ['vods'] },
  { id: 'rounds', telas: ['rounds', 'duelos', 'tabela'] },
  { id: 'goals', telas: ['goals'] },
];

/** "/maps/" e "/maps" são a mesma página. */
export const semBarraNoFim = (caminho: string): string => (caminho.length > 1 ? caminho.replace(/\/+$/, '') : caminho) || '/';

const TELA_DO_CAMINHO: ReadonlyMap<string, Tela> = new Map((Object.entries(CAMINHO_DA_TELA) as [Tela, string][]).map(([tela, caminho]) => [caminho, tela]));

/** A tela de um endereço de dentro do site ("/rounds?de=..."); null = não é das que se escondem (Pessoas, conta). */
export const telaDoCaminho = (para: string): Tela | null => TELA_DO_CAMINHO.get(semBarraNoFim(para.replace(/[?#].*$/, ''))) ?? null;

/** O valor de "jogador" no endereço que mostra a tabela com todos (o botão "All" da tela dos jogadores). */
export const TODOS_OS_JOGADORES = 'todos';
