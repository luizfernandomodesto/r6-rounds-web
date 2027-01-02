/** A porta de entrada do motor: ler a planilha uma vez, calcular cada painel quando um filtro muda. */
export type * from './tipos.ts';
export { lerPlanilha, NOME_DA_ABA, qualAba, type AbaRecebida } from './leitura.ts';
export { roundsDeCadaMapa } from './ligacao.ts';
export { bombCurto, CATALOGO, mapasConhecidos } from './catalogo.ts';
export {
  conversaoDeOpk,
  diaISO,
  formatarDia,
  formatarKD,
  formatarNumero,
  formatarPct,
  formatarRelogio,
  lerDia,
  lerRelogio,
} from './valores.ts';
export {
  painelHomepage,
  tabelaDeMapas,
  type Duelos,
  type FiltroDeMapas,
  type FiltroHomepage,
  type LinhaDaHomepage,
  type PainelHomepage,
  type Semana,
  type VitoriasDoLado,
} from './paineis/homepage.ts';
export { painelBombStats, type LinhaDeBomb, type MapaNoBombStats, type PainelBombStats } from './paineis/bombStats.ts';
export type { JogadorENumeros, NumerosDoJogador } from './paineis/jogadores.ts';
export { rating, ratingDoTime } from './rating.ts';
export {
  painelStratsStats,
  type FiltroDeStrats,
  type LinhaDeStrat,
  type PainelStratsStats,
} from './paineis/stratsStats.ts';
export {
  painelIndividualStats,
  type BlocoIndividual,
  type GrupoIndividual,
  type LinhaIndividual,
  type PainelIndividualStats,
} from './paineis/individualStats.ts';
export {
  painelRoundTracker,
  stratsDisponiveis,
  type FiltroDeRounds,
  type LinhaDoTracker,
  type PainelRoundTracker,
} from './paineis/roundTracker.ts';
export {
  faixasDoRelogio,
  painelRelogio,
  tabelaKillTimings,
  type Faixa,
  type FiltroDeEventos,
  type KillsEMortes,
  type Media,
  type PainelRelogio,
  type RelogioDoJogador,
} from './paineis/killTimings.ts';
export { adversariosDoPeriodo, mapasEBombs, periodoDosDados } from './paineis/opcoes.ts';
