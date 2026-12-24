import type { Texto } from './tipos';

/** O que aparece em toda tela: moldura, estados e avisos. */
export const comum = {
  pular: { en: 'Skip to content', pt: 'Pular para o conteúdo' },
  menu: { en: 'Main menu', pt: 'Menu principal' },
  inicio: { en: 'Home', pt: 'Início' },
  mapas: { en: 'Maps', pt: 'Mapas' },
  jogadores: { en: 'Players', pt: 'Jogadores' },
  rounds: { en: 'Rounds', pt: 'Rounds' },
  idioma: { en: 'Language', pt: 'Idioma' },
  conta: { en: 'Account', pt: 'Conta' },
  contaDe: { en: 'Account: {nome}', pt: 'Conta: {nome}' },
  administrador: { en: 'Administrator', pt: 'Administrador' },
  pessoas: { en: 'People', pt: 'Pessoas' },
  esperandoNoMenu: { en: '{n} waiting', pt: '{n} esperando' },
  dadosDaConta: { en: 'Account settings', pt: 'Dados da conta' },
  sair: { en: 'Sign out', pt: 'Sair' },

  carregando: { en: 'Loading', pt: 'Carregando' },
  carregandoOsDados: { en: 'Loading data', pt: 'Carregando os dados' },
  tentarDeNovo: { en: 'Try again', pt: 'Tentar de novo' },
  semRede: { en: 'No connection', pt: 'Sem conexão' },
  naoCarregou: { en: 'Data failed to load.', pt: 'Falha ao carregar os dados.' },
  quebrou: { en: 'Something went wrong on this page.', pt: 'Algo deu errado nesta página.' },
  recarregar: { en: 'Reload', pt: 'Recarregar' },
  semDadosTitulo: { en: 'No data yet', pt: 'Nenhum dado ainda' },
  esperaMinutos: { en: 'Try again in {n} min.', pt: 'Tentar de novo em {n} min.' },
  esperaSegundos: { en: 'Try again in {n} s.', pt: 'Tentar de novo em {n} s.' },

  atualizado: { en: 'Updated {dia}', pt: 'Atualizado em {dia}' },
  atualizadoAs: { en: 'Updated {dia} {hora}', pt: 'Atualizado em {dia} às {hora}' },
  planilhaParou: { en: 'No sheet update since {dia} {hora}', pt: 'Planilha sem envio desde {dia} às {hora}' },
  fonte: { en: 'Source: team sheet', pt: 'Fonte: planilha do time' },

  avisos: { en: 'Sheet warnings ({n})', pt: 'Avisos da planilha ({n})' },
  avisosSoAdmin: { en: 'Visible to administrators only', pt: 'Visível só para administradores' },
  linhasDoAviso: { en: 'Rows: {linhas}', pt: 'Linhas: {linhas}' },
  abaRounds: { en: 'Round Data', pt: 'Round Data' },
  abaMapas: { en: 'Homepage', pt: 'Homepage' },
  abaEventos: { en: 'Kill Timings', pt: 'Kill Timings' },

  visaoGeral: { en: 'Overview', pt: 'Visão geral' },
  naoAchei: { en: 'Page not found', pt: 'Página não encontrada' },

  cancelar: { en: 'Cancel', pt: 'Cancelar' },
  fechar: { en: 'Close', pt: 'Fechar' },
} satisfies Record<string, Texto>;
