import type { Texto } from './tipos';

/** Textos das logos dos times, em People (só administrador). */
export const logos = {
  titulo: { en: 'Team Logos', pt: 'Logos Dos Times' },
  explicacao: { en: 'For a team without logo, one image is enough: it is used in both modes. PNG, JPG, WebP or SVG.', pt: 'Para um time sem logo, uma imagem basta: ela vale nos dois modos. PNG, JPG, WebP ou SVG.' },
  semLogoConta: { en: 'Without logo: {n}', pt: 'Sem logo: {n}' },
  todosTem: { en: 'All teams have a logo', pt: 'Todos os times têm logo' },
  buscar: { en: 'Search team', pt: 'Buscar time' },
  nenhumAchado: { en: 'No team with this name', pt: 'Nenhum time com este nome' },
  foraDaPlanilha: { en: 'Not In The Sheet Anymore', pt: 'Fora Da Planilha' },
  semLogo: { en: 'Without Logo', pt: 'Sem Logo' },
  comLogo: { en: 'With Logo', pt: 'Com Logo' },
  /** Os que mudaram nesta visita e continuam no lugar de antes. */
  postasAgora: { en: 'Added Now', pt: 'Colocadas Agora' },
  tiradasAgora: { en: 'Removed Now', pt: 'Removidas Agora' },

  // os quadros
  claro: { en: 'Light Mode', pt: 'Modo Claro' },
  escuro: { en: 'Dark Mode', pt: 'Modo Escuro' },
  por: { en: 'Add Image', pt: 'Colocar Imagem' },
  trocar: { en: 'Replace', pt: 'Trocar' },
  enviada: { en: 'Added here', pt: 'Colocada aqui' },
  igualAoClaro: { en: 'Same as Light Mode', pt: 'Igual ao Modo Claro' },
  igualAoEscuro: { en: 'Same as Dark Mode', pt: 'Igual ao Modo Escuro' },
  doSite: { en: 'Comes with the site', pt: 'Vem com o site' },
  doPrincipal: { en: 'From the main team', pt: 'Do time principal' },
  umaBasta: { en: 'One is enough', pt: 'Uma basta' },
  remover: { en: 'Remove', pt: 'Remover' },
  removerDe: { en: 'Remove the {modo} logo of {nome}', pt: 'Remover a logo de {nome} do {modo}' },
  quadro: { en: '{nome}, {modo}: {acao}. {estado}', pt: '{nome}, {modo}: {acao}. {estado}' },
  abrindo: { en: 'Opening image', pt: 'Abrindo a imagem' },

  // depois de mudar
  salva: { en: '{modo} logo saved', pt: 'Logo do {modo} salva' },
  removida: { en: '{modo} logo removed', pt: 'Logo do {modo} removida' },
  desfazer: { en: 'Undo', pt: 'Desfazer' },
  desfazerDe: { en: 'Undo the change to the logo of {nome}', pt: 'Desfazer a mudança na logo de {nome}' },

  // o nome que o site mostra
  mudarNome: { en: 'Change the displayed name of {nome}', pt: 'Mudar o nome exibido de {nome}' },
  nomeExibido: { en: 'Displayed name of {nome}', pt: 'Nome exibido de {nome}' },
  salvarNome: { en: 'Save Name', pt: 'Salvar Nome' },
  cancelar: { en: 'Cancel', pt: 'Cancelar' },
  naPlanilha: { en: 'Sheet: {nome}', pt: 'Planilha: {nome}' },
  restaurar: { en: 'Restore', pt: 'Restaurar' },
  restaurarDe: { en: 'Restore the sheet name: {nome}', pt: 'Restaurar o nome da planilha: {nome}' },
  nomeSalvo: { en: 'Name saved', pt: 'Nome salvo' },
  nomeRestaurado: { en: 'Sheet name restored', pt: 'Nome da planilha restaurado' },
  nomeRepetido: { en: 'The sheet now has another team with this name.', pt: 'A planilha agora tem outro time com este nome.' },

  // a janela
  previa: { en: '{modo} Logo: {nome}', pt: 'Logo Do {modo}: {nome}' },
  noSite: { en: 'Size on the site', pt: 'Tamanho no site' },
  salvar: { en: 'Save', pt: 'Salvar' },
  nosDois: { en: 'Used in both modes until the other one is added.', pt: 'Vale nos dois modos até a outra ser colocada.' },
  outroDoSite: { en: '{modo} keeps the logo that comes with the site until another one is added.', pt: 'O {modo} continua com a logo que vem com o site até outra ser colocada.' },
  temFundo: { en: 'The image has a solid background around the logo.', pt: 'A imagem tem um fundo de uma cor só em volta da logo.' },
  tirarFundo: { en: 'Remove Background', pt: 'Tirar O Fundo' },
  pequena: { en: 'Small image: it can look blurry.', pt: 'Imagem pequena: pode ficar borrada.' },

  // o que não serve
  recusada_tipo: { en: 'File not accepted. Use PNG, JPG, WebP or SVG.', pt: 'Arquivo não aceito. Usar PNG, JPG, WebP ou SVG.' },
  recusada_tamanho: { en: 'File too big. The limit is 20 MB.', pt: 'Arquivo grande demais. O limite é 20 MB.' },
  recusada_estragada: { en: 'The image did not open. Try another file.', pt: 'A imagem não abriu. Tentar outro arquivo.' },
  recusada_vazia: { en: 'The image is empty: everything in it is transparent.', pt: 'A imagem está vazia: tudo nela é transparente.' },
  umaPorVez: { en: 'One image at a time.', pt: 'Uma imagem por vez.' },

  // os times
  adicionar: { en: 'Add Team', pt: 'Adicionar Time' },
  adicionarTexto: { en: 'For a team that is not in the sheet yet. The name must be the one the sheet will use.', pt: 'Para um time que ainda não está na planilha. O nome tem que ser o que a planilha vai usar.' },
  nome: { en: 'Team Name', pt: 'Nome Do Time' },
  nomeErrado: { en: 'Name with letters or numbers, up to {n} characters.', pt: 'Nome com letras ou números, até {n} caracteres.' },
  adicionado: { en: 'Added by hand, not in the sheet yet', pt: 'Adicionado à mão, ainda fora da planilha' },
  apagar: { en: 'Delete Team', pt: 'Apagar Time' },
  apagarTitulo: { en: 'Delete {nome}', pt: 'Apagar {nome}' },
  apagarTexto: { en: 'The team leaves this list, with the logos and the displayed name added for it.', pt: 'O time sai desta lista, com as logos e o nome exibido colocados para ele.' },
  mudouDeNome: { en: 'The sheet has no team with this name now. If the name changed, the logo and the displayed name can go to the new one.', pt: 'A planilha não tem mais um time com este nome. Se o nome mudou, a logo e o nome exibido podem ir para o novo.' },
  nomeNovo: { en: 'New name', pt: 'Nome novo' },
  escolherTime: { en: 'Choose team', pt: 'Escolher time' },
  passar: { en: 'Move Logo', pt: 'Passar A Logo' },
  passarNome: { en: 'Move Name', pt: 'Passar O Nome' },
  doisNomes: { en: '{para} already has a displayed name: {fica}. It stays, and {vai} is deleted, unless it is replaced here.', pt: '{para} já tem um nome exibido: {fica}. Ele continua, e {vai} é apagado, a não ser que a troca seja marcada aqui.' },
  trocarPor: { en: 'Replace {fica} with {vai}', pt: 'Trocar {fica} por {vai}' },
} satisfies Record<string, Texto>;
