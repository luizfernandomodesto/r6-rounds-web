/** As análises além dos painéis da planilha (ver inspiracao/SPEC.md). Funções puras; a saída vira JSON. */
export * from './tipos.ts';
export {
  anexarOponentes,
  eventosPorRound,
  jogosDeMapa,
  posicaoDoJogador,
  roundsDaAnalise,
  temKills,
  videoDoLink,
  type JogoDeMapa,
} from './selecao.ts';
export { linhaDoTempo, linhasDoTempo, type LanceDoRound, type LinhaDoTempo } from './linhaDoTempo.ts';
export { comMenosRounds, JANELA_DE_TROCA } from './trocas.ts';
export {
  DURACAO_DA_ACAO,
  listaDeDuelos,
  operadorNoRound,
  pontoNoMapa,
  type Duelo,
  type FiltroDeDuelos,
} from './duelos.ts';
export { painelSituacao, type PainelSituacao, type PorSituacao } from './situacao.ts';
export { painelAberturas, type AberturasDoJogador, type AberturasDoTime, type PainelAberturas } from './aberturas.ts';
export { painelGanhosPerdidos, type GanhosPerdidos, type NumerosDeRounds, type PainelGanhosPerdidos } from './ganhosPerdidos.ts';
export { painelUltimoVivo, type PainelUltimoVivo, type UltimoVivoDoJogador } from './ultimoVivo.ts';
export {
  blocoParaATendencia,
  desempenhoPorJogo,
  jogadorNoTempo,
  MAPAS_DA_TENDENCIA,
  MINIMO_DE_ROUNDS_DO_JOGO,
  type Desempenho,
  type DesempenhoNoJogo,
  type BlocoDeDias,
  type JogadorNoBloco,
  type Trecho,
} from './jogos.ts';
export { operadorMaisUsado, painelOperadores, type LinhaDeOperador, type OperadoresDoLado, type PainelOperadores } from './operadores.ts';
export {
  MINIMO_DE_ROUNDS_DO_MAPA,
  rankingDeMapas,
  roundsPorDuelo,
  serieDaHomepage,
  type MapaNoRanking,
  type PontoDaSerie,
  type RankingDeMapas,
  type RoundsPorDuelo,
} from './inicio.ts';
export {
  MINIMO_DE_ROUNDS_DO_JOGADOR,
  perfilDoJogador,
  type MapaDoJogador,
  type NumeroComMedia,
  type PerfilDoJogador,
} from './perfil.ts';
export { coberturaDosDados, type CoberturaDosDados } from './cobertura.ts';
export { bansDoMapa, derrotasRecentes, roundsDosBombs, type Banido, type BansNoMapa, type RoundsDoBomb } from './mapa.ts';
export { compararJogadores, conversaoDeOpkDoTime, kdDoTime, MEDIDAS, type JogadorComparado, type Medida } from './comparacao.ts';
