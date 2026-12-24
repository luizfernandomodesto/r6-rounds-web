/** Os endereços do site. Os quatro destinos do menu e as telas que ficam dentro deles. */
export const CAMINHOS = {
  inicio: '/',
  scrims: '/scrims',
  mapas: '/maps',
  tabela: '/maps/table',
  jogadores: '/players',
  rounds: '/rounds',
  duelos: '/rounds/duels',
  round: '/rounds/round',
  tabelaDeRounds: '/rounds/table',
  pessoas: '/people',
  conta: '/account',
  entrar: '/entrar',
  criarConta: '/criar-conta',
  novaSenha: '/nova-senha',
  instalar: '/instalar',
} as const;

export type Destino = 'inicio' | 'mapas' | 'jogadores' | 'rounds';

/** O nome no menu (chave em textos/comum) e o endereço de cada destino. */
export const DESTINOS: readonly { id: Destino; caminho: string }[] = [
  { id: 'inicio', caminho: CAMINHOS.inicio },
  { id: 'mapas', caminho: CAMINHOS.mapas },
  { id: 'jogadores', caminho: CAMINHOS.jogadores },
  { id: 'rounds', caminho: CAMINHOS.rounds },
];

/** "/maps/" e "/maps" são a mesma página. */
export const semBarraNoFim = (caminho: string): string => (caminho.length > 1 ? caminho.replace(/\/+$/, '') : caminho) || '/';
