import type { Texto } from './tipos';

/** Textos da tela "Dados da conta". */
export const conta = {
  titulo: { en: 'Account Settings', pt: 'Dados Da Conta' },
  perfil: { en: 'Profile', pt: 'Perfil' },
  nome: { en: 'Name', pt: 'Nome' },
  usuario: { en: 'Username', pt: 'Usuário' },
  papel: { en: 'Role', pt: 'Função' },
  jogador: { en: 'Player', pt: 'Jogador' },
  semJogador: { en: 'None', pt: 'Nenhum' },
  senha: { en: 'Password', pt: 'Senha' },
  senhaAtual: { en: 'Current Password', pt: 'Senha Atual' },
  senhaNova: { en: 'New Password', pt: 'Senha Nova' },
  trocar: { en: 'Change Password', pt: 'Trocar Senha' },
  trocada: { en: 'Password changed. Other devices are signed out.', pt: 'Senha trocada. Os outros aparelhos saíram.' },
  aparelhos: { en: 'Sign Out', pt: 'Sair' },
  sairDaqui: { en: 'This Device', pt: 'Deste Aparelho' },
  sairDeTodos: { en: 'All Devices', pt: 'De Todos Os Aparelhos' },
  sairDeTodosTitulo: { en: 'Sign Out On All Devices', pt: 'Sair De Todos Os Aparelhos' },
  sairDeTodosTexto: { en: 'This device is signed out too.', pt: 'Este aparelho também sai.' },
  idioma: { en: 'Language And Theme', pt: 'Idioma E Tema' },
} satisfies Record<string, Texto>;
