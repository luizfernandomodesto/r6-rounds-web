import { ABAS } from '../planilha/nomes';

/** As abas, na ordem e com os nomes da planilha. O caminho é o endereço de cada uma. */
export const LISTA_DE_ABAS = [
  { id: 'homepage', caminho: '/', nome: ABAS.homepage },
  { id: 'bombStats', caminho: '/bomb-stats', nome: ABAS.bombStats },
  { id: 'stratsStats', caminho: '/strats-stats', nome: ABAS.stratsStats },
  { id: 'individualStats', caminho: '/individual-stats', nome: ABAS.individualStats },
  { id: 'roundTracker', caminho: '/round-tracker', nome: ABAS.roundTracker },
  { id: 'roundData', caminho: '/round-data', nome: ABAS.roundData },
  { id: 'killTimings', caminho: '/kill-timings', nome: ABAS.killTimings },
] as const;

export type IdDaAba = (typeof LISTA_DE_ABAS)[number]['id'];

export const CAMINHOS = {
  pessoas: '/pessoas',
  minhaConta: '/minha-conta',
  entrar: '/entrar',
  criarConta: '/criar-conta',
  novaSenha: '/nova-senha',
  instalar: '/instalar',
} as const;

/** "/bomb-stats/" e "/bomb-stats" são a mesma página. */
export const semBarraNoFim = (caminho: string): string => (caminho.length > 1 ? caminho.replace(/\/+$/, '') : caminho) || '/';

export function abaDoCaminho(caminho: string): IdDaAba | null {
  const limpo = semBarraNoFim(caminho);
  return LISTA_DE_ABAS.find((aba) => aba.caminho === limpo)?.id ?? null;
}
