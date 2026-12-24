import { type CodigoDeErro, MAXIMO_DA_SENHA, MINIMO_DA_SENHA } from './contrato';

/** A senha digitada do mesmo jeito em qualquer teclado: "é" é sempre a mesma letra. */
export const normalizarSenha = (senha: string): string => senha.normalize('NFKC');
export const normalizarLogin = (login: string): string => login.normalize('NFKC').trim().toLowerCase();

const PALAVRAS_BATIDAS = [
  'password', 'passw0rd', 'senha', 'minhasenha', 'mudar', 'qwerty', 'qwertyuiop', 'asdfghjkl', 'abcdef', 'letmein',
  'welcome', 'admin', 'administrador', 'iloveyou', 'teamo', 'brasil', 'futebol', 'flamengo', 'corinthians', 'palmeiras',
  'rainbow', 'rainbowsix', 'rainbow6', 'rainbowsixsiege', 'siege', 'r6siege', 'ubisoft', 'esports', 'scrim', 'treino',
];
const SEQUENCIAS = ['01234567890123456789', '98765432109876543210', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiopasdfghjklzxcvbnm'];

const soLetras = (texto: string): string =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * O que há de errado com a senha, ou null se serve. A tela usa para avisar na hora; o servidor confere de novo e ainda
 * olha a lista das senhas mais comuns do mundo.
 */
export function problemaDaSenha(senha: string, login = '', nome = ''): CodigoDeErro | null {
  const texto = normalizarSenha(senha);
  const tamanho = [...texto].length;
  if (tamanho < MINIMO_DA_SENHA) return 'senha_curta';
  if (tamanho > MAXIMO_DA_SENHA) return 'senha_longa';

  const base = soLetras(texto);
  const pedacos = [login, login.split('@')[0] ?? '', ...nome.split(/\s+/), nome].map(soLetras).filter((p) => p.length >= 4);
  // parecida = tirando o nome ou o usuário, sobra quase nada
  if (pedacos.some((p) => base.includes(p) && base.replaceAll(p, '').length < 6)) return 'senha_parecida';

  if (new Set(texto.toLowerCase()).size < 5) return 'senha_comum'; // "aaaaaaaaaa", "1212121212"
  if (SEQUENCIAS.some((s) => base.length > 0 && s.includes(base))) return 'senha_comum';
  const semEnfeite = base.replace(/^\d+|\d+$/g, '');
  if (PALAVRAS_BATIDAS.includes(semEnfeite) || PALAVRAS_BATIDAS.includes(base)) return 'senha_comum';
  if (/^(.{1,6})\1+$/.test(base)) return 'senha_comum'; // "abcabcabcabc"
  return null;
}
