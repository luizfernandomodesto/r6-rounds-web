import type { Texto } from './tipos';

/** Entrar, criar conta, esperar, senha nova e o primeiro administrador. */
export const entrada = {
  entrar: { pt: 'Entrar', en: 'Log in' },
  usuario: { pt: 'Usuário', en: 'Username' },
  senha: { pt: 'Senha', en: 'Password' },
  mostrarSenha: { pt: 'Mostrar a senha', en: 'Show password' },
  semConta: { pt: 'Ainda não tem conta?', en: 'No account yet?' },
  criarConta: { pt: 'Criar conta', en: 'Create account' },
  valeQuandoAceitar: {
    pt: 'Ela começa a valer quando o administrador aceitar.',
    en: 'It starts working when the administrator accepts it.',
  },
  outraLingua: { pt: 'English', en: 'Português' },
  trocarLingua: { pt: 'Ver o site em inglês', en: 'View the site in Portuguese' },

  nome: { pt: 'Seu nome', en: 'Your name' },
  nomeAjuda: { pt: 'Como o administrador conhece você.', en: 'The name the administrator knows you by.' },
  usuarioAjuda: {
    pt: 'De 3 a 60 letras ou números, sem espaço. Pode ser um e-mail.',
    en: '3 to 60 letters or numbers, no spaces. It can be an email.',
  },
  senhaAjuda: { pt: '10 letras ou mais. Uma frase é uma boa senha.', en: '10 characters or more. A phrase makes a good password.' },
  pedirAcesso: { pt: 'Pedir acesso', en: 'Ask for access' },
  jaTemConta: { pt: 'Já tem conta?', en: 'Already have an account?' },
  nomeErrado: { pt: 'O nome precisa ter de 2 a 60 letras.', en: 'The name needs 2 to 60 characters.' },
  usuarioErrado: {
    pt: 'O usuário precisa ter de 3 a 60 letras ou números, sem espaço.',
    en: 'The username needs 3 to 60 letters or numbers, no spaces.',
  },

  esperandoTitulo: {
    pt: 'Sua conta está esperando o administrador aceitar',
    en: 'Your account is waiting for the administrator to accept it',
  },
  esperandoComo: { pt: 'Você pediu acesso como {login}.', en: 'You asked for access as {login}.' },
  esperandoAbreSozinha: {
    pt: 'Quando ele aceitar, esta página abre o site sozinha. Não precisa criar outra conta.',
    en: 'When they accept, this page opens the site by itself. You do not need another account.',
  },
  esperandoSoEntrar: {
    pt: 'Quando ele aceitar, é só entrar. Não precisa criar outra conta.',
    en: 'When they accept, just log in. You do not need another account.',
  },
  verSeAceitou: { pt: 'Ver se já aceitou', en: 'Check if accepted' },
  aindaNao: { pt: 'Ainda não aceitou.', en: 'Not accepted yet.' },
  olhando: { pt: 'Olhando', en: 'Checking' },

  bloqueadoTitulo: { pt: 'Seu acesso está bloqueado', en: 'Your access is blocked' },
  recusadoTitulo: { pt: 'Seu pedido não foi aceito', en: 'Your request was not accepted' },
  faleComAdmin: { pt: 'Fale com o administrador.', en: 'Talk to the administrator.' },
  voltar: { pt: 'Voltar', en: 'Back' },

  senhaNovaTitulo: { pt: 'Criar senha nova', en: 'Set a new password' },
  senhaNovaPara: { pt: 'Senha nova para {nome}, usuário {login}.', en: 'New password for {nome}, username {login}.' },
  senhaNova: { pt: 'Senha nova', en: 'New password' },
  guardarSenha: { pt: 'Guardar a senha', en: 'Save password' },
  senhaTrocada: { pt: 'Senha trocada', en: 'Password changed' },
  senhaTrocadaTexto: { pt: 'Agora é só entrar com a senha nova.', en: 'Now log in with the new password.' },
  linkSemCodigo: {
    pt: 'Este link está incompleto. Peça outro ao administrador.',
    en: 'This link is incomplete. Ask the administrator for a new one.',
  },
  irParaEntrar: { pt: 'Ir para a entrada', en: 'Go to log in' },

  instalarTitulo: { pt: 'Criar o primeiro administrador', en: 'Create the first administrator' },
  instalarTexto: {
    pt: 'Só quem tem o código de instalação consegue. Cada código vale uma vez.',
    en: 'Only someone with the setup code can do this. Each code works once.',
  },
  codigo: { pt: 'Código de instalação', en: 'Setup code' },
  criarAdministrador: { pt: 'Criar administrador', en: 'Create administrator' },

  semConfiguracaoTitulo: { pt: 'O site ainda não está pronto', en: 'The site is not ready yet' },
  semConfiguracaoTexto: {
    pt: 'Falta terminar a instalação: as duas senhas do servidor ainda não foram preenchidas.',
    en: 'Setup is not finished: the two server secrets have not been filled in yet.',
  },
  foraTitulo: { pt: 'O site não respondeu', en: 'The site did not answer' },
} satisfies Record<string, Texto>;
