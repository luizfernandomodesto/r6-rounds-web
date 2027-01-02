import type { Item } from '../../../shared/visao';
import { agenda } from './agenda';
import { comum } from './comum';
import { inicio } from './inicio';
import { jogadores } from './jogadores';
import { mapas } from './mapas';
import { operadores } from './operadores';
import { rounds } from './rounds';
import { statsPage } from './statsPage';
import { strats } from './strats';
import { tabelas } from './tabelas';
import type { Texto } from './tipos';
import { vods } from './vods';

/** Textos da tela "Visibilidade" (só administrador): o que cada tipo de conta vê. */
export const visao = {
  titulo: { en: 'Visibility', pt: 'Visibilidade' },
  sub: { en: 'Pages and widgets by role. Administrators always see everything.', pt: 'Telas e quadrados por função. Administradores veem sempre tudo.' },
  porJogador: { en: 'Includes data by player', pt: 'Tem dados por jogador' },
  telaInteira: { en: 'Whole Page', pt: 'Tela Inteira' },
  paraQuem: { en: '{item}: {papel}', pt: '{item}: {papel}' },
  dentroDaTela: { en: '{tela}, {quadrado}', pt: '{tela}, {quadrado}' },
};

const numeros: Texto = { en: 'Key Numbers', pt: 'Números Principais' };
const opkPorMapa: Texto = { en: 'OPK By Map', pt: 'OPK Por Mapa' };
const porBomb: Texto = { en: 'Players By Bombsite', pt: 'Jogadores Por Bomb' };
const porStrat: Texto = { en: 'Players By Strat', pt: 'Jogadores Por Strat' };

/** O nome de cada tela e de cada quadrado: o título que ele tem no site, quando tem. */
export const nomesDaVisao: Record<Item, Texto> = {
  inicio: comum.inicio,
  'inicio.mapas': inicio.winrateDeMapas,
  'inicio.lados': tabelas.sideWinrate,
  'inicio.tempo': tabelas.noTempo,
  'inicio.opens': tabelas.opens,
  'inicio.strats': inicio.stratsATrabalhar,
  'inicio.fracos': inicio.mapasATrabalhar,
  'inicio.goals': comum.goals,
  'inicio.agenda': agenda.titulo,

  vods: vods.titulo,
  'vods.lista': vods.lista,

  mapas: mapas.titulo,
  'mapas.winrate': inicio.winrateDeMapas,
  'mapas.numeros': numeros,
  'mapas.ranking': inicio.mapasPorWinrate,
  'mapas.rankingOpk': opkPorMapa,
  'mapas.bombs': mapas.bombs,
  'mapas.bombsJogadores': porBomb,
  'mapas.tempo': tabelas.noTempo,
  'mapas.bans': mapas.bans,
  'mapas.duelos': inicio.porDuelo,
  'mapas.perdidos': mapas.perdidos,
  'mapas.operadores': mapas.operadores,

  geral: { en: 'Maps Overview', pt: 'Visão Geral Dos Mapas' },
  'geral.winrate': inicio.winrate,
  'geral.numeros': numeros,
  'geral.ranking': inicio.mapasPorWinrate,
  'geral.rankingOpk': opkPorMapa,
  'geral.bombs': mapas.bombs,
  'geral.bombsJogadores': porBomb,
  'geral.tempo': tabelas.noTempo,
  'geral.bans': mapas.bans,
  'geral.duelos': inicio.porDuelo,
  'geral.perdidos': mapas.perdidos,
  'geral.operadores': mapas.operadores,

  strats: strats.titulo,
  'strats.destaques': { en: 'Best And Worst Strats', pt: 'Melhores E Piores Strats' },
  'strats.lista': { en: 'Strat List', pt: 'Lista De Strats' },
  'strats.abrir': { en: 'Open Strat (Arrow)', pt: 'Abrir A Strat (Setinha)' },
  'strats.jogadores': porStrat,
  'strats.rounds': { en: 'Rounds By Strat', pt: 'Rounds Por Strat' },
  'strats.irParaRounds': { en: 'Button To Rounds', pt: 'Botão Para Rounds' },

  jogadores: jogadores.titulo,
  'jogadores.resumo': { en: 'Player Summary', pt: 'Resumo Do Jogador' },
  'jogadores.tags': jogadores.tags,
  'jogadores.comparado': jogadores.comparacao,
  'jogadores.tempo': jogadores.noTempo,
  'jogadores.mapaDeDuelos': jogadores.mapaDeDuelos,
  'jogadores.operadores': operadores.titulo,
  'jogadores.porMapa': jogadores.porMapa,
  'jogadores.relogio': jogadores.tempoDeRound,
  'jogadores.ganhos': jogadores.ganhosXPerdidos,
  'jogadores.situacao': jogadores.situacaoDoRound,
  'jogadores.duelosDoTime': jogadores.opkXOpd,
  'jogadores.opkDeCada': jogadores.opkDeCada,
  'jogadores.opdDeCada': jogadores.opdDeCada,
  'jogadores.ultimoVivo': jogadores.ultimoVivo,
  'jogadores.todos': jogadores.todosOsJogadores,

  rounds: rounds.titulo,
  'rounds.numeros': numeros,
  'rounds.lista': { en: 'Round List', pt: 'Lista De Rounds' },
  'rounds.setaDaStrat': { en: 'Strat Arrow', pt: 'Setinha Da Strat' },


  round: { en: 'Single Round', pt: 'Um Round' },
  'round.destaque': { en: 'Result And Video', pt: 'Resultado E Vídeo' },
  'round.linhaDoTempo': rounds.killsEMortesTitulo,
  'round.dados': rounds.dadosDoRound,

  tabela: rounds.tabelaCompleta,
  'tabela.tracker': rounds.abaRoundTracker,
  'tabela.rounds': rounds.abaRoundData,
  'tabela.eventos': rounds.abaKillTimings,

  goals: comum.goals,
  'goals.time': { en: 'Team Goals', pt: 'Goals Do Time' },
  'goals.jogadores': { en: 'Player Goals', pt: 'Goals Dos Jogadores' },


  stats: statsPage.titulo,
  'stats.times': statsPage.abaTimes,
  'stats.bombsites': statsPage.abaBombsites,
  'stats.jogadores': statsPage.abaJogadores,
  'stats.operadores': statsPage.abaOperadores,
};

/** Os quadrados que já saíram do site: o registro de atividade antigo ainda fala deles, e continua dizendo o quê. */
export const quadradosQueSairam: Readonly<Record<string, Texto>> = {
  'inicio.vods': vods.titulo,
  'mapas.strats': comum.strats,
  'mapas.stratsJogadores': porStrat,
  'mapas.jogadores': comum.jogadores,
  'geral.jogadores': comum.jogadores,
  'jogadores.aberturas': jogadores.aberturas,
  'goals.outros': { en: 'Goals Of Other Players', pt: 'Goals Dos Outros Jogadores' },
};

/** O mesmo, das telas que saíram inteiras. Um quadrado de uma delas aparece com o nome da tela. */
export const telasQueSairam: Readonly<Record<string, Texto>> = {
  partidas: { en: 'Official Matches', pt: 'Partidas Oficiais' },
};
