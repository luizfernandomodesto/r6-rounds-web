import type { Texto } from './tipos';

/** O que aparece em todas as páginas: navegação, estados, avisos. */
export const comum = {
  pular: { pt: 'Pular para o conteúdo', en: 'Skip to content' },
  abas: { pt: 'Abas', en: 'Tabs' },
  contaDe: { pt: 'Conta de {nome}', en: 'Account of {nome}' },
  administrador: { pt: 'administrador', en: 'administrator' },
  quem: { pt: '{nome}, {papel}', en: '{nome}, {papel}' },
  pessoas: { pt: 'Pessoas', en: 'People' },
  esperandoNoMenu: { pt: '{n} esperando', en: '{n} waiting' },
  minhaConta: { pt: 'Minha conta', en: 'My account' },
  sair: { pt: 'Sair', en: 'Log out' },

  carregando: { pt: 'Carregando', en: 'Loading' },
  carregandoOsDados: { pt: 'Carregando os dados', en: 'Loading the data' },
  tentarDeNovo: { pt: 'Tentar de novo', en: 'Try again' },
  semRede: {
    pt: 'Não deu para falar com o site. Veja a internet e tente de novo.',
    en: 'Could not reach the site. Check your connection and try again.',
  },
  naoCarregou: { pt: 'Não deu para carregar os dados.', en: 'Could not load the data.' },
  semDadosTitulo: { pt: 'Ainda não chegou nada da planilha', en: 'Nothing has arrived from the spreadsheet yet' },
  semDadosTexto: {
    pt: 'Quando a planilha mandar os dados, eles aparecem aqui.',
    en: 'When the spreadsheet sends the data, it shows up here.',
  },
  esperaMinutos: { pt: 'Tente de novo em {n} min.', en: 'Try again in {n} min.' },
  esperaSegundos: { pt: 'Tente de novo em {n} s.', en: 'Try again in {n} s.' },

  filtros: { pt: 'Filtros', en: 'Filters' },
  filtrosSaoSeus: {
    pt: 'Estes filtros são só seus. Ninguém mais vê o que você muda aqui.',
    en: 'These filters are yours only. Nobody else sees what you change here.',
  },
  limparFiltros: { pt: 'Limpar filtros', en: 'Clear filters' },
  dataComo: { pt: 'mm/dd/aa', en: 'mm/dd/yy' },
  abrirCalendario: { pt: 'Abrir o calendário de {campo}', en: 'Open the calendar for {campo}' },
  dataErrada: { pt: 'Escreva a data como mês/dia/ano: 12/31/26.', en: 'Type the date as month/day/year: 12/31/26.' },

  atualizadoEm: { pt: 'Dados atualizados em {dia} às {hora}.', en: 'Data updated on {dia} at {hora}.' },
  planilhaParou: {
    pt: 'A planilha não fala com o site desde {dia} às {hora}.',
    en: 'The spreadsheet has not talked to the site since {dia} at {hora}.',
  },

  avisosDaPlanilha: { pt: 'Avisos da planilha ({n})', en: 'Spreadsheet warnings ({n})' },
  avisosSoAdmin: { pt: 'Só os administradores veem estes avisos.', en: 'Only administrators see these warnings.' },
  linhasDoAviso: { pt: 'Linhas: {linhas}', en: 'Rows: {linhas}' },
  abaDoAviso_rounds: { pt: 'Round Data', en: 'Round Data' },
  abaDoAviso_mapas: { pt: 'Homepage', en: 'Homepage' },
  abaDoAviso_eventos: { pt: 'Kill Timings', en: 'Kill Timings' },

  verEmTabela: { pt: 'Ver em tabela', en: 'View as table' },
  link: { pt: 'Link', en: 'Link' },

  naoAchei: { pt: 'Não encontrei esta página', en: 'Page not found' },
  naoAcheiTexto: { pt: 'O endereço pode estar errado.', en: 'The address may be wrong.' },
  irParaHomepage: { pt: 'Ir para a Homepage', en: 'Go to Homepage' },

  emObras: { pt: 'Esta aba ainda está sendo feita', en: 'This tab is still being built' },
  emObrasTexto: {
    pt: 'Por enquanto, os números dela continuam na planilha.',
    en: 'For now, its numbers are still in the spreadsheet.',
  },
  cancelar: { pt: 'Cancelar', en: 'Cancel' },
  fechar: { pt: 'Fechar', en: 'Close' },
} satisfies Record<string, Texto>;
