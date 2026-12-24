import type { Texto } from './tipos';

/** O que aparece em toda tela: moldura, estados e avisos. */
export const comum = {
  pular: { en: 'Skip to content', pt: 'Pular para o conteúdo' },
  menu: { en: 'Main menu', pt: 'Menu principal' },
  inicio: { en: 'Home', pt: 'Início' },
  vods: { en: 'VOD Lookup', pt: 'Busca De VODs' },
  vodsCurto: { en: 'VODs', pt: 'VODs' },
  mapas: { en: 'Maps', pt: 'Mapas' },
  strats: { en: 'Strats', pt: 'Strats' },
  jogadores: { en: 'Players', pt: 'Jogadores' },
  rounds: { en: 'Rounds', pt: 'Rounds' },
  idioma: { en: 'Language', pt: 'Idioma' },
  escurecer: { en: 'Dark Mode', pt: 'Modo Escuro' },
  clarear: { en: 'Light Mode', pt: 'Modo Claro' },
  conta: { en: 'Account', pt: 'Conta' },
  contaDe: { en: 'Account: {nome}', pt: 'Conta: {nome}' },
  administrador: { en: 'Administrator', pt: 'Administrador' },
  pessoas: { en: 'People', pt: 'Pessoas' },
  esperandoNoMenu: { en: '{n} waiting', pt: '{n} esperando' },
  visao: { en: 'Visibility', pt: 'Visibilidade' },
  dadosDaConta: { en: 'Account Settings', pt: 'Dados Da Conta' },
  sair: { en: 'Sign Out', pt: 'Sair' },

  carregando: { en: 'Loading', pt: 'Carregando' },
  carregandoOsDados: { en: 'Loading data', pt: 'Carregando os dados' },
  tentarDeNovo: { en: 'Try Again', pt: 'Tentar De Novo' },
  semRede: { en: 'No connection', pt: 'Sem conexão' },
  naoCarregou: { en: 'Data failed to load.', pt: 'Falha ao carregar os dados.' },
  quebrou: { en: 'Something went wrong on this page.', pt: 'Algo deu errado nesta página.' },
  recarregar: { en: 'Reload', pt: 'Recarregar' },
  semDadosTitulo: { en: 'No Data Yet', pt: 'Nenhum Dado Ainda' },
  esperaMinutos: { en: 'Try again in {n} min.', pt: 'Tentar de novo em {n} min.' },
  esperaSegundos: { en: 'Try again in {n} s.', pt: 'Tentar de novo em {n} s.' },

  atualizado: { en: 'Updated {dia}', pt: 'Atualizado em {dia}' },
  atualizadoAs: { en: 'Updated {dia} {hora}', pt: 'Atualizado em {dia} às {hora}' },
  planilhaParou: { en: 'No sheet update since {dia} {hora}', pt: 'Planilha sem envio desde {dia} às {hora}' },
  fonte: { en: 'Source: team sheet', pt: 'Fonte: planilha do time' },

  avisos: { en: 'Sheet Warnings ({n})', pt: 'Avisos Da Planilha ({n})' },
  avisosSoAdmin: { en: 'Visible to administrators only', pt: 'Visível só para administradores' },
  linhasDoAviso: { en: 'Rows: {linhas}', pt: 'Linhas: {linhas}' },
  abaRounds: { en: 'Round Data', pt: 'Round Data' },
  abaMapas: { en: 'Homepage', pt: 'Homepage' },
  abaEventos: { en: 'Kill Timings', pt: 'Kill Timings' },

  naoAchei: { en: 'Page Not Found', pt: 'Página Não Encontrada' },
  telaEscondida: { en: 'Page Not Available For This Account', pt: 'Página Não Disponível Para Esta Conta' },

  cancelar: { en: 'Cancel', pt: 'Cancelar' },
  fechar: { en: 'Close', pt: 'Fechar' },
} satisfies Record<string, Texto>;
