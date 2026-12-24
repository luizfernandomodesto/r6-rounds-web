/**
 * Os tipos do motor. Tudo aqui vira JSON sem perder nada (sem Map, Set ou classe),
 * para o servidor poder ler a planilha e o navegador poder fazer as contas.
 */

/** Uma célula como a planilha entrega: o texto mostrado, um número, uma data serial ou uma caixinha. */
export type Celula = string | number | boolean | null | undefined;
export type Linha = readonly Celula[];
/** Uma aba: lista de linhas. A linha dos títulos pode ter outras em cima dela. */
export type Tabela = readonly Linha[];

/** Dia como o Google guarda: quantos dias desde 30/12/1899 (12/01/26 = 46357). */
export type Dia = number;
/** O que os filtros aceitam como dia: o número acima, "2026-12-01", "12/01/26" ou "12/01/2026" (mês/dia/ano). */
export type EntradaDeDia = Dia | string | null | undefined;

export type Lado = 'atk' | 'def';
export type Duelo = 'OPK' | 'OPD';
export type Resultado = 'W' | 'L';
export type ResultadoDoMapa = 'W' | 'L' | 'T';
export type Tier = 1 | 2 | 3;
/** 'fora-do-vod' = "Not in the VOD"; 'nao-jogado' = "Not Played". */
export type Situacao = 'normal' | 'fora-do-vod' | 'nao-jogado';

/** Um texto que aparece na tela, nas duas línguas do site. */
export interface Texto {
  pt: string;
  en: string;
}

export interface Jogador {
  /** Como está no título da coluna de kills ("Fulano Kills" -> "Fulano"). */
  nome: string;
  /** Outros jeitos de escrever o mesmo jogador, tirados dos outros títulos dele. */
  apelidos: string[];
}

/** Uma linha da aba dos rounds. As listas por jogador seguem a ordem de `Dados.jogadores`. */
export interface Round {
  /** Número da linha na aba (o mesmo que aparece na planilha). */
  linha: number;
  dia: Dia | null;
  adversario: string;
  /** O nome exatamente como está na célula; só vem quando é diferente de `adversario` (espaço ou tab sobrando). */
  adversarioNaCelula?: string;
  tier: Tier | null;
  mapa: string;
  situacao: Situacao;
  numero: number | null;
  lado: Lado | null;
  bomb: string;
  strat: string;
  resultado: Resultado | null;
  /** O texto da coluna W/L em maiúsculas (pode ser "NOT PLAYED"). */
  wl: string;
  duelo: Duelo | null;
  /** Posição em `Dados.jogadores` de quem abriu ou tomou o primeiro duelo; null = ninguém marcado. */
  duelista: number | null;
  /** null = célula vazia; "?" = não deu para ver. */
  kills: (number | '?' | null)[];
  mortes: number[];
  objetivos: number[];
  umContraX: number[];
  /** Personagem de cada jogador (colunas "OP"); vazio enquanto não estiver preenchido. */
  operadores: string[];
  bans: { nossos: string[]; deles: string[] };
  url: string;
  destaque: boolean;
}

export interface Placar {
  nos: number;
  eles: number;
}

export interface BansDaMetade {
  nossos: string[];
  deles: string[];
}

/** Uma linha da tabela da Homepage: um mapa jogado. */
export interface MapaJogado {
  linha: number;
  dia: Dia | null;
  adversario: string;
  adversarioNaCelula?: string;
  tier: Tier | null;
  mapa: string;
  atk: Placar | null;
  def: Placar | null;
  /** Soma das duas metades: é dela que saem W, L e T, como na planilha. */
  resultado: ResultadoDoMapa | null;
  /** O texto da coluna RESULT, digitado à mão. */
  placarEscrito: string;
  /** false = o RESULT escrito não é a soma das metades; null = falta um dos dois. */
  placarConfere: boolean | null;
  bansAtk: BansDaMetade;
  bansDef: BansDaMetade;
  /** Endereço do vídeo, quando a planilha manda o endereço (o texto "Link" sozinho vira vazio). */
  link: string;
}

export type TipoDeEvento = 'kill' | 'morte' | 'plant';

/** Uma linha da aba Kill Timings. */
export interface Evento {
  linha: number;
  dia: Dia | null;
  adversario: string;
  mapa: string;
  numero: number | null;
  lado: Lado | null;
  resultado: Resultado | null;
  bomb: string;
  /** Posição em `Dados.jogadores`; null = "?" ou "Enemy". */
  jogador: number | null;
  /** O nome como está na aba. */
  quem: string;
  tipo: TipoDeEvento;
  /** Segundos que faltavam no relógio do round (2:20 = 140). */
  relogio: number | null;
  /** Segundos depois do plant. */
  posPlant: number | null;
  url: string;
  /** Posição em `Dados.rounds` do round deste evento; null = não achei. */
  round: number | null;
}

export type NivelDoAviso = 'erro' | 'aviso' | 'info';

/** Algo que a leitura achou estranho. Nunca derruba o site: a tela mostra o texto e segue. */
export interface Aviso {
  nivel: NivelDoAviso;
  /** Nome curto e fixo, para a tela agrupar (ex.: "coluna-faltando"). */
  codigo: string;
  aba: NomeDaAba | null;
  coluna?: string;
  texto: Texto;
  quantos?: number;
  /** Até 20 números de linha, como aparecem na planilha. */
  linhas?: number[];
}

export type NomeDaAba = 'rounds' | 'mapas' | 'eventos';

export interface Dados {
  versao: 1;
  jogadores: Jogador[];
  rounds: Round[];
  mapas: MapaJogado[];
  eventos: Evento[];
  avisos: Aviso[];
}

/** O peso de um tier: ligado (1), desligado (0) ou um número. */
export type Peso = boolean | number;
export interface Tiers {
  1: Peso;
  2: Peso;
  3: Peso;
}

export interface Periodo {
  inicio?: EntradaDeDia;
  fim?: EntradaDeDia;
}

/** O filtro que todos os painéis de números têm em comum. */
export interface FiltroBase extends Periodo {
  /** A caixinha "Specify Opponent". Ligada, o tier é ignorado, como na planilha. */
  porAdversario?: boolean;
  /** Vazio com a caixinha ligada = todos os adversários, sem olhar o tier. */
  adversario?: string;
  /** Mais de um ao mesmo tempo (a planilha só tem um): valem os rounds de qualquer um deles, somados ao de cima. */
  adversarios?: readonly string[];
  /** Sem isto, os três tiers ligados. */
  tiers?: Tiers;
}

export interface Opcoes {
  /**
   * Ligado (padrão): repete os números da planilha, até nos poucos pontos em que ela conta errado
   * (a lista está no CONTRATO.md). Desligado: conta o certo.
   */
  igualPlanilha?: boolean;
  catalogo?: Catalogo;
}

export interface MapaDoCatalogo {
  nome: string;
  /** Está na lista de mapas da Homepage? */
  naHomepage: boolean;
  /** Bombs na ordem das listas da planilha, com o nome completo: "(Bank) CEO". */
  bombs: string[];
  /** Ordem dos bombs na aba Bomb Stats, quando é outra. */
  ordemNoBombStats?: string[];
  /** Bombs que a aba Bomb Stats não conta porque o rótulo dela está escrito diferente. */
  bombsQueAPlanilhaPerde?: string[];
}
export type Catalogo = readonly MapaDoCatalogo[];
