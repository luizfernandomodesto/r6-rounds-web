/**
 * O que o servidor e as telas combinam: rotas, formatos e códigos. A explicação em texto está no CONTRATO.md.
 * Horas são sempre milissegundos desde 1970 (o que Date.now() devolve).
 */
import type { Item } from './visao';

export type Estado = 'esperando' | 'aceito' | 'bloqueado' | 'recusado';
/** Os tipos de conta que a pessoa escolhe ao pedir acesso. Staff é a comissão: técnico, analista, manager. */
export const PAPEIS_DO_PEDIDO = ['player', 'staff'] as const;
export type PapelDoPedido = (typeof PAPEIS_DO_PEDIDO)[number];
/** Administrador ninguém pede: outro administrador é quem dá. */
export type Papel = PapelDoPedido | 'admin';

/** Quem está usando o site. */
export interface Pessoa {
  id: string;
  nome: string;
  login: string;
  papel: Papel;
  /** O jogador que esta conta é, pelo nome do título das colunas da planilha; null = nenhum. Só o administrador muda. */
  jogador: string | null;
  /** Só vem (true) na conta do primeiro administrador, o dono do site. */
  dono?: true;
}

export interface RespostaSituacao {
  /** false = ainda não existe administrador: mostrar a tela de instalação. */
  instalado: boolean;
  /** false = falta preencher as variáveis secretas na hospedagem. */
  configurado: boolean;
}

/**
 * O cabeçalho com que um administrador pede o site como ele é para uma conta Player ou Staff (o valor é um PapelDoPedido). Só vale
 * para administrador; de qualquer outra conta, é como se não viesse.
 */
export const VER_COMO = 'X-Ver-Como';

export interface RespostaEu {
  pessoa: Pessoa;
  /** Só vem (true) quando é um administrador vendo o site como Player ou Staff: "pessoa.papel" é o que ele escolheu, e nada é gravado. */
  vendo?: true;
  /** As telas e os quadrados que este tipo de conta não vê (shared/visao.ts). Vazio para o administrador. */
  escondidos: Item[];
  /** Só vem para o administrador: o que está esperando por ele. */
  admin?: { esperando: number; remessaSegurada: boolean };
}

export interface SituacaoDaPlanilha {
  contato: number | null;
  segurada: boolean;
  /** Ela continua com uma versão que o administrador descartou (ou da qual voltou): nada entra até ela mudar, por decisão dele. */
  descartada: boolean;
}

export interface RespostaSituacaoDosDados {
  /** Muda quando os dados mudam; null = ainda não chegou nada da planilha. */
  versao: string | null;
  /** Quando esta versão chegou. */
  recebidaEm: number | null;
  /** A última vez que a planilha disse "continua tudo igual" (ou mandou algo novo). */
  conferidaEm: number | null;
  /** Só para administrador: a última vez que a planilha falou com o site, com ou sem mudança, e se o que ela tem espera a decisão ou já foi descartado. */
  planilha?: SituacaoDaPlanilha;
  /** O mesmo de `RespostaEu`: se for diferente do que está na tela, o administrador mudou o que esta conta vê. */
  escondidos: Item[];
  /** Até que dia vai a agenda do time ("2031-01-20"); null = nunca chegou, ou a conta não a vê. A Home só guarda o lugar dela quando existe. */
  agendaAte: string | null;
  /** A versão das logos enviadas e dos nomes trocados que esta conta vê (shared/times.ts): se for outra, a tela pede a lista de novo. '' = nenhuma. */
  logos: string;
}

/** O que cada tipo de conta não vê. */
export interface RespostaVisao {
  escondidos: Record<PapelDoPedido, Item[]>;
}

// ---------------------------------------------------------------- os dados da planilha

export const FORMATO_DA_REMESSA = 1;

/** Uma aba como a planilha mostra. A linha i de "linhas" é a linha (primeiraLinha + i) da planilha. */
export interface TabelaCrua {
  primeiraLinha: number;
  /**
   * A 1ª é a dos títulos. Sempre texto, como aparece na planilha. Uma linha pode ser mais curta que a dos títulos: o que
   * falta é vazio. Linha em branco no meio vem como [].
   */
  linhas: string[][];
}

export interface Remessa {
  formato: typeof FORMATO_DA_REMESSA;
  tabelas: {
    /** A tabela de baixo da Homepage: uma linha por mapa jogado, com os 12 bans. */
    mapas: TabelaCrua;
    /** Uma linha por round. */
    rounds: TabelaCrua;
    /** Kill Timings: uma linha por kill, morte ou plant. */
    eventos: TabelaCrua;
  };
}

export type NomeDaTabela = keyof Remessa['tabelas'];
export const TABELAS: readonly NomeDaTabela[] = ['mapas', 'rounds', 'eventos'];

export interface AvisoDaRemessa {
  codigo:
    | 'menos_linhas' // a tabela encolheu muito: antes, agora
    | 'menos_celulas' // as linhas estão lá, mas muita coisa foi apagada: antes, agora
    | 'coluna_opcional_faltando' // colunas
    | 'erro_na_planilha' // células com #REF!, #N/A...: quantos
    | 'link_estranho' // links que não começam com https://: quantos
    | 'tabela_vazia';
  tabela: NomeDaTabela;
  quantos?: number;
  antes?: number;
  agora?: number;
  colunas?: string[];
}

export interface ResumoDaRemessa {
  id: number;
  versao: string;
  recebidaEm: number;
  /** Bytes comprimidos (o que cada pessoa baixa) e abertos. */
  tamanho: number;
  tamanhoAberto: number;
  linhas: Record<NomeDaTabela, number>;
  avisos: AvisoDaRemessa[];
}

// ---------------------------------------------------------------- administração

export interface UsuarioNaLista {
  id: string;
  nome: string;
  login: string;
  estado: Estado;
  papel: Papel;
  criadoEm: number;
  /** Quando e quem aceitou, recusou ou bloqueou por último. */
  decididoEm: number | null;
  decididoPor: string | null;
  ultimoAcesso: number | null;
  sessoesAbertas: number;
  /** O jogador ligado a esta conta; null = nenhum. */
  jogador: string | null;
  /** O primeiro administrador: ninguém o bloqueia, remove, rebaixa nem desconecta. */
  dono: boolean;
  /** Foi quem gerou a senha da planilha que vale agora: bloquear, remover ou rebaixar desliga essa senha. */
  fezAChave: boolean;
  /** O mesmo, com a senha do coletor das partidas oficiais. */
  fezAChaveDasPartidas: boolean;
  /** O mesmo, com a senha do coletor de stats (r6tv.online). */
  fezAChaveDosStats: boolean;
}

export interface RespostaUsuarios {
  usuarios: UsuarioNaLista[];
}

export interface RespostaLinkDeSenha {
  /** Juntar com o endereço do site: location.origin + caminho. Aparece uma vez só. */
  caminho: string;
  expiraEm: number;
}

export const TIPOS_DE_EVENTO = [
  'instalou',
  'cadastro',
  'cadastro_repetido',
  'aceitou',
  'recusou',
  'bloqueou',
  'desbloqueou',
  'removeu',
  'promoveu',
  'rebaixou', // só em registro antigo: hoje quem deixa de ser administrador vira staff ou player
  'virou_staff',
  'virou_player',
  'entrou',
  'saiu',
  'saiu_de_todos',
  'derrubou_sessoes',
  'ligou_jogador',
  'desligou_jogador',
  'entrada_errada',
  'entrada_negada',
  'entrada_travada',
  'gerou_link_senha',
  'senha_trocada',
  'senha_trocada_por_link',
  'gerou_chave_envio',
  'chave_envio_desligada',
  'pedidos_apagados',
  'dados_recebidos',
  'dados_segurados',
  'dados_recusados',
  'dados_liberados',
  'dados_entraram_sozinhos',
  'dados_descartados',
  'dados_voltaram',
  'escondeu',
  'mostrou',
  'criou_goal',
  'mudou_goal',
  'apagou_goal',
  'trocou_logo',
  'tirou_logo',
  'mudou_logo_de_time',
  'adicionou_time',
  'apagou_time',
  'mudou_nome_de_time',
  'restaurou_nome_de_time',
  'gerou_chave_partidas',
  'chave_partidas_desligada',
  'mudou_filtro_partidas',
  'pausou_partidas',
  'retomou_partidas',
  'releu_partidas',
  'desfez_partidas',
  'partidas_falharam',
  'partidas_voltaram',
  'gerou_chave_stats',
  'chave_stats_desligada',
  'stats_recebidos',
  'stats_recusados',
  'voltou_stats',
  'retomou_stats',
] as const;
export type TipoDeEvento = (typeof TIPOS_DE_EVENTO)[number];

export interface EventoDoRegistro {
  id: number;
  quando: number;
  tipo: TipoDeEvento;
  /** Quem fez (nome na época); null = ninguém conhecido, ou a própria planilha. */
  quem: string | null;
  /** Em quem ou no que foi feito. */
  alvo: string | null;
  /** País de onde veio, quando a hospedagem informa (duas letras). */
  pais: string | null;
  detalhe: Record<string, string | number> | null;
}

export interface RespostaRegistro {
  eventos: EventoDoRegistro[];
  /** Mandar em "antes" para ver os mais velhos; null = acabou. */
  proximo: number | null;
}

export interface RespostaAdminDados {
  atual: ResumoDaRemessa | null;
  /** Chegou muito menor que a atual e espera a decisão do administrador. */
  segurada: ResumoDaRemessa | null;
  /** O mesmo de `SituacaoDaPlanilha`. */
  descartada: boolean;
  anteriores: ResumoDaRemessa[];
  /** A última vez que a planilha falou com o site, com ou sem mudança. */
  conferidaEm: number | null;
  /** A última remessa recusada, se veio depois da última aceita. */
  ultimaRecusa: { quando: number; codigo: CodigoDeErro; tabela?: string; colunas?: string[] } | null;
  chave: { existe: boolean; criadaEm: number | null };
}

export interface RespostaChaveDeEnvio {
  /** Aparece uma vez só: é o que se cola na caixinha da planilha, ou no Secret do coletor das partidas. */
  chave: string;
  criadaEm: number;
}

// ---------------------------------------------------------------- erros

/** Toda resposta que não é 2xx nem 304 é { erro: CodigoDeErro, ... }. O texto para mostrar está em mensagens.ts. */
export const CODIGOS_DE_ERRO = {
  // do pedido
  pedido_invalido: 400,
  campo_invalido: 400,
  origem: 403,
  nao_existe: 404,
  metodo: 405,
  grande_demais: 413,
  muitas_tentativas: 429,
  interno: 500,
  sem_configuracao: 503,
  // de entrada e contas
  sem_sessao: 401,
  login_ou_senha: 401,
  esperando: 403,
  bloqueado: 403,
  recusado: 403,
  so_administrador: 403,
  nao_instalado: 409,
  ja_instalado: 409,
  codigo_errado: 403,
  senha_atual_errada: 400,
  senha_curta: 400,
  senha_longa: 400,
  senha_comum: 400,
  senha_parecida: 400,
  link_invalido: 410,
  dono: 403,
  estado_errado: 409,
  // dos dados
  sem_dados: 404,
  assinatura: 401,
  data_fora: 401,
  repetida: 409,
  velha: 409,
  formato: 422,
  coluna_faltando: 422,
  vazia: 422,
  muito_menor: 409,
  // dos goals
  so_comissao: 403,
  tipo_de_arquivo: 415,
  envio_incompleto: 409,
  sem_espaco: 507,
  goals_demais: 507,
  so_olhar: 403,
  // das logos dos times
  imagem_invalida: 415,
  logos_cheias: 507,
  nome_de_outro_time: 409,
  ja_tem_nome: 409,
} as const;
export type CodigoDeErro = keyof typeof CODIGOS_DE_ERRO;

export interface RespostaDeErro {
  erro: CodigoDeErro;
  /** Em "campo_invalido": qual campo. */
  campo?: string;
  /** Em "muitas_tentativas": segundos até poder tentar de novo (também no cabeçalho Retry-After). */
  espera?: number;
  /** Em "coluna_faltando": onde e quais. */
  tabela?: string;
  colunas?: string[];
  /** Em "muito_menor": o que encolheu. */
  avisos?: AvisoDaRemessa[];
  /** Em "nome_de_outro_time": de qual (como está na planilha). */
  time?: string;
}

/** O que a planilha recebe de volta. */
export interface RespostaDoEnvio {
  situacao: 'gravada' | 'sem_mudanca';
  linhas: Record<NomeDaTabela, number>;
}
export interface RespostaDaConferencia {
  /** true = o site não tem estes dados: mande a remessa inteira. */
  precisa: boolean;
  situacao: 'atual' | 'segurada' | 'descartada' | 'diferente';
}

// ---------------------------------------------------------------- limites que a tela também usa

export const MINIMO_DA_SENHA = 10;
export const MAXIMO_DA_SENHA = 128;
export const FORMATO_DO_LOGIN = /^[a-z0-9][a-z0-9._+@-]{2,59}$/;
export const MAXIMO_DO_NOME = 60;
export const MAXIMO_DO_JOGADOR = 60;
