import type { Texto } from './tipos';

/** Entrar, pedir acesso, esperar, senha nova e o primeiro administrador. */
export const entrada = {
  chamada: { en: 'Team scrim stats', pt: 'Números dos scrims do time' },
  entrar: { en: 'Sign in', pt: 'Entrar' },
  pedirAcesso: { en: 'Request access', pt: 'Pedir acesso' },
  usuario: { en: 'Username', pt: 'Usuário' },
  senha: { en: 'Password', pt: 'Senha' },
  mostrar: { en: 'Show', pt: 'Mostrar' },
  esconder: { en: 'Hide', pt: 'Esconder' },
  nome: { en: 'Name', pt: 'Nome' },
  nomeAjuda: { en: 'Name or nickname', pt: 'Nome ou apelido' },
  usuarioAjuda: { en: '3 to 60 letters or numbers, no spaces. Email accepted.', pt: 'De 3 a 60 letras ou números, sem espaço. E-mail aceito.' },
  senhaAjuda: { en: 'At least 10 characters', pt: 'Pelo menos 10 caracteres' },
  enviarPedido: { en: 'Send request', pt: 'Enviar pedido' },
  nomeErrado: { en: 'Name: 2 to 60 characters.', pt: 'Nome: de 2 a 60 letras.' },
  usuarioErrado: { en: 'Username: 3 to 60 letters or numbers, no spaces.', pt: 'Usuário: de 3 a 60 letras ou números, sem espaço.' },
  avisoAdmin: { en: 'New accounts need administrator approval.', pt: 'Conta nova precisa de aprovação do administrador.' },

  esperandoTitulo: { en: 'Account waiting for approval', pt: 'Conta esperando aprovação' },
  esperandoComo: { en: 'Username: {login}', pt: 'Usuário: {login}' },
  abreSozinha: { en: 'Opens automatically after approval', pt: 'Abre sozinha depois da aprovação' },
  abreNaMao: { en: 'Automatic check stopped. Sign in after approval.', pt: 'Conferência automática parada. Entrar depois da aprovação.' },
  conferirDeNovo: { en: 'Check again', pt: 'Conferir de novo' },
  conferindo: { en: 'Checking', pt: 'Conferindo' },
  aindaNao: { en: 'Not approved yet', pt: 'Ainda sem aprovação' },
  bloqueadoTitulo: { en: 'Access blocked', pt: 'Acesso bloqueado' },
  recusadoTitulo: { en: 'Request refused', pt: 'Pedido recusado' },
  falarComAdmin: { en: 'Contact the administrator.', pt: 'Falar com o administrador.' },
  voltar: { en: 'Back', pt: 'Voltar' },

  senhaNovaTitulo: { en: 'New password', pt: 'Senha nova' },
  senhaNovaPara: { en: 'Account: {nome} ({login})', pt: 'Conta: {nome} ({login})' },
  senhaNova: { en: 'New password', pt: 'Senha nova' },
  salvarSenha: { en: 'Save password', pt: 'Salvar senha' },
  senhaTrocada: { en: 'Password changed. Sign in with the new password.', pt: 'Senha trocada. Entrar com a senha nova.' },
  irParaEntrar: { en: 'Go to sign in', pt: 'Ir para a entrada' },

  instalarTitulo: { en: 'First administrator', pt: 'Primeiro administrador' },
  instalarTexto: { en: 'The setup code is required. Each code works once.', pt: 'Precisa do código de instalação. Cada código vale uma vez.' },
  codigo: { en: 'Setup code', pt: 'Código de instalação' },
  criarAdministrador: { en: 'Create administrator', pt: 'Criar administrador' },

  semConfiguracaoTitulo: { en: 'Site not ready', pt: 'Site ainda não está pronto' },
  semConfiguracaoTexto: { en: 'Setup unfinished: the two server secrets are missing.', pt: 'Instalação incompleta: faltam as duas senhas do servidor.' },
  foraTitulo: { en: 'Site not responding', pt: 'Site sem resposta' },
} satisfies Record<string, Texto>;
