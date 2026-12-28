import type { Progresso } from '../../../shared/goals';
import type { Texto } from './tipos';

/** Textos da tela dos goals: o que se pede ao time ou a um jogador. */
export const goals = {
  novo: { en: 'New Goal', pt: 'Novo Goal' },
  novoCurto: { en: 'New', pt: 'Novo' },
  novoPara: { en: 'New Goal: {nome}', pt: 'Novo Goal: {nome}' },
  time: { en: 'Team', pt: 'Time' },
  quadroDoTime: { en: 'Team Goals', pt: 'Goals Do Time' },

  nAbertos: { en: '{n} open', pt: '{n} abertos' },
  umAberto: { en: '1 open', pt: '1 aberto' },
  nAtrasados: { en: '{n} overdue', pt: '{n} atrasados' },
  umAtrasado: { en: '1 overdue', pt: '1 atrasado' },

  semAbertos: { en: 'No Open Goals', pt: 'Nenhum Goal Aberto' },
  verTodos: { en: 'All Goals', pt: 'Todos Os Goals' },
  verOsN: { en: 'All {n} Goals', pt: 'Os {n} Goals' },
  naoCarregou: { en: 'Goals failed to load.', pt: 'Falha ao carregar os goals.' },

  jogadores: { en: 'Players', pt: 'Jogadores' },
  todos: { en: 'All Players', pt: 'Todos Os Jogadores' },
  nEscolhidos: { en: '{n} Selected', pt: '{n} Escolhidos' },

  feitosDe: { en: '{feitos} of {total} done', pt: '{feitos} de {total} feitos' },
  feitos: { en: 'Done ({n})', pt: 'Feitos ({n})' },
  placar: { en: 'Goals', pt: 'Goals' },
  placarPorExtenso: { en: 'Goals: {feitos} of {total} done', pt: 'Goals: {feitos} de {total} feitos' },
  nenhum: { en: 'No goals', pt: 'Nenhum goal' },
  vazio: { en: 'No Goals Yet', pt: 'Nenhum Goal Ainda' },

  ambos: { en: 'Both Sides', pt: 'Ambos' },
  ataque: { en: 'Attack', pt: 'Ataque' },
  defesa: { en: 'Defense', pt: 'Defesa' },

  progresso: { en: 'Progress', pt: 'Progresso' },
  semPrazo: { en: 'No Due Date', pt: 'Sem Prazo' },
  passou: { en: 'Overdue', pt: 'Atrasado' },
  hoje: { en: 'Today', pt: 'Hoje' },
  amanha: { en: 'Tomorrow', pt: 'Amanhã' },
  nDias: { en: '{n} Days Left', pt: 'Faltam {n} Dias' },

  editar: { en: 'Edit Goal', pt: 'Editar Goal' },
  apagar: { en: 'Delete Goal', pt: 'Apagar Goal' },
  apagarTexto: { en: 'The goal and its attachment are removed for everyone.', pt: 'O goal e o anexo dele somem para todos.' },
  sumiu: { en: 'Goal already deleted. List updated.', pt: 'Goal já apagado. Lista atualizada.' },

  verImagem: { en: 'Open Image: {nome}', pt: 'Abrir Imagem: {nome}' },
  verVideo: { en: 'Open Video: {nome}', pt: 'Abrir Vídeo: {nome}' },
  verPdf: { en: 'Open PDF: {nome}', pt: 'Abrir PDF: {nome}' },
  fechar: { en: 'Close', pt: 'Fechar' },
  videoNaoAbriu: { en: 'This browser cannot play the video. Download it to watch.', pt: 'Este navegador não toca o vídeo. Baixar para assistir.' },
  imagemNaoAbriu: { en: 'Image failed to load.', pt: 'Falha ao abrir a imagem.' },
  baixar: { en: 'Download', pt: 'Baixar' },

  para: { en: 'For', pt: 'Para' },
  privado: { en: 'Private', pt: 'Privado' },
  privadoPara: { en: 'Private (Only {nomes} And {ultimo} Can See)', pt: 'Privado (Só {nomes} E {ultimo} Podem Ver)' },
  lado: { en: 'Side', pt: 'Lado' },
  texto: { en: 'Goal', pt: 'Goal' },
  faltam: { en: '{n} left', pt: 'Restam {n}' },
  prazo: { en: 'Due Date', pt: 'Prazo' },
  abrirCalendario: { en: 'Open Calendar', pt: 'Abrir Calendário' },
  anexo: { en: 'Attachment', pt: 'Anexo' },
  escolherArquivo: { en: 'Choose File', pt: 'Escolher Arquivo' },
  arrastar: { en: 'Or drop or paste it here', pt: 'Ou arrastar ou colar aqui' },
  limites: { en: 'Image up to {imagem}, video up to {video}, PDF up to {pdf}', pt: 'Imagem até {imagem}, vídeo até {video}, PDF até {pdf}' },
  preparando: { en: 'Preparing file', pt: 'Preparando o arquivo' },
  enviando: { en: 'Uploading {n}%', pt: 'Enviando {n}%' },
  tirar: { en: 'Remove Attachment', pt: 'Tirar Anexo' },
  tentarEnvio: { en: 'Try Again', pt: 'Tentar De Novo' },

  criar: { en: 'Create Goal', pt: 'Criar Goal' },
  salvar: { en: 'Save', pt: 'Salvar' },
  salvando: { en: 'Saving', pt: 'Salvando' },
  descartar: { en: 'Discard Changes', pt: 'Descartar Mudanças' },
  descartarTexto: { en: 'Nothing typed here is saved.', pt: 'Nada do que foi escrito fica salvo.' },
  descartarBotao: { en: 'Discard', pt: 'Descartar' },
  continuar: { en: 'Keep Editing', pt: 'Continuar Editando' },

  faltaTexto: { en: 'Text missing.', pt: 'Falta o texto.' },
  faltaPrazo: { en: 'Date missing. Set one or check No Due Date.', pt: 'Falta a data. Escolher uma ou marcar Sem Prazo.' },
  arquivoDeOutroTipo: { en: 'File not accepted. Use an image, a video (MP4, MOV, WebM) or a PDF.', pt: 'Arquivo não aceito. Usar imagem, vídeo (MP4, MOV, WebM) ou PDF.' },
  imagemGrande: { en: 'Image over {n}.', pt: 'Imagem com mais de {n}.' },
  videoGrande: { en: 'Video over {n}.', pt: 'Vídeo com mais de {n}.' },
  pdfGrande: { en: 'PDF over {n}.', pt: 'PDF com mais de {n}.' },
  umPorGoal: { en: 'One file per goal. The first one was used.', pt: 'Um arquivo por goal. O primeiro foi usado.' },
  sumiuNoMeio: { en: 'Goal deleted by another account. Create Goal saves it again as new.', pt: 'Goal apagado por outra conta. Criar Goal salva de novo como novo.' },
} satisfies Record<string, Texto>;

export const nomesDoProgresso: Record<Progresso, Texto> = {
  novo: { en: 'Not Started', pt: 'Não Começou' },
  andando: { en: 'In Progress', pt: 'Em Andamento' },
  feito: { en: 'Done', pt: 'Feito' },
};
