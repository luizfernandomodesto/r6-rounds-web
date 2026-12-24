import type { Texto } from './tipos';

/** Textos da tela "Dados da conta". */
export const conta = {
  titulo: { en: 'Account settings', pt: 'Dados da conta' },
  perfil: { en: 'Profile', pt: 'Perfil' },
  nome: { en: 'Name', pt: 'Nome' },
  usuario: { en: 'Username', pt: 'Usuário' },
  papel: { en: 'Role', pt: 'Função' },
  membro: { en: 'Member', pt: 'Membro' },
  admin: { en: 'Admin', pt: 'Administrador' },
  dono: { en: 'Owner', pt: 'Dono' },
  jogador: { en: 'Player', pt: 'Jogador' },
  semJogador: { en: 'None', pt: 'Nenhum' },
  senha: { en: 'Password', pt: 'Senha' },
  senhaAtual: { en: 'Current password', pt: 'Senha atual' },
  senhaNova: { en: 'New password', pt: 'Senha nova' },
  trocar: { en: 'Change password', pt: 'Trocar senha' },
  trocada: { en: 'Password changed. Other devices are signed out.', pt: 'Senha trocada. Os outros aparelhos saíram.' },
  aparelhos: { en: 'Sign out', pt: 'Sair' },
  sairDaqui: { en: 'This device', pt: 'Deste aparelho' },
  sairDeTodos: { en: 'All devices', pt: 'De todos os aparelhos' },
  sairDeTodosTitulo: { en: 'Sign out on all devices', pt: 'Sair de todos os aparelhos' },
  sairDeTodosTexto: { en: 'This device is signed out too.', pt: 'Este aparelho também sai.' },
  idioma: { en: 'Language', pt: 'Idioma' },
} satisfies Record<string, Texto>;
