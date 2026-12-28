/** As contas da tela dos goals: o prazo, a ordem, de quem é cada um e o texto com link. Nada daqui desenha. */
import type { Pessoa } from '../../../../shared/contrato';
import { daComissao, type Goal, type LadoDoGoal, mesmoJogador, type TipoDeAnexo } from '../../../../shared/goals';
import type { Lado } from '../../../../shared/painel/src/index.ts';
import { marcadasEm } from '../../componentes/marcadas';

const DIA = 24 * 60 * 60 * 1000;
const dois = (n: number): string => String(n).padStart(2, '0');

/** O dia de hoje no aparelho de quem olha: "2031-01-05". */
export const diaDeHoje = (agora = new Date()): string => `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;

/** Quantos dias faltam para o prazo: 0 = é hoje, -2 = passou anteontem. As duas datas são dias do calendário, sem hora nem fuso. */
export const diasQueFaltam = (prazo: string, hoje: string): number => Math.round((Date.parse(`${prazo}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`)) / DIA);

export type Falta = { quando: 'passou' | 'hoje' | 'amanha' } | { quando: 'dias'; dias: number };

/** O que dizer do prazo de um goal aberto; null = sem prazo ou já feito. */
export function quantoFalta({ prazo, progresso }: Pick<Goal, 'prazo' | 'progresso'>, hoje: string): Falta | null {
  if (!prazo || progresso === 'feito') return null;
  const dias = diasQueFaltam(prazo, hoje);
  if (dias < 0) return { quando: 'passou' };
  if (dias === 0) return { quando: 'hoje' };
  return dias === 1 ? { quando: 'amanha' } : { quando: 'dias', dias };
}

/** Os abertos: o prazo mais perto primeiro, os sem prazo depois e, entre iguais, o mais novo primeiro. */
export const abertos = (goals: readonly Goal[]): Goal[] =>
  goals.filter((g) => g.progresso !== 'feito').sort((a, b) => (a.prazo ?? '9').localeCompare(b.prazo ?? '9') || b.criadoEm - a.criadoEm);

/** Quantos cartões por linha no bloco do time, no máximo cinco: seis ficam três e três, e não cinco e um sozinho. */
export const cartoesPorLinha = (n: number): number => Math.ceil(n / Math.ceil(n / 5));

/** Abertos com o prazo vencido. */
export const atrasados = (goals: readonly Goal[], hoje: string): Goal[] => goals.filter((g) => quantoFalta(g, hoje)?.quando === 'passou');

/** Os feitos: o último que ficou pronto primeiro. */
export const feitos = (goals: readonly Goal[]): Goal[] => goals.filter((g) => g.progresso === 'feito').sort((a, b) => (b.feitoEm ?? 0) - (a.feitoEm ?? 0) || b.criadoEm - a.criadoEm);

/**
 * Os que contam hoje: os sem prazo e os que ainda estão no prazo, feitos ou não. O que passou do prazo não conta mais.
 */
export const noPrazo = (goals: readonly Goal[], hoje: string): Goal[] => goals.filter((g) => g.prazo === null || diasQueFaltam(g.prazo, hoje) >= 0);

/** O "0 / 1" de um jogador: quantos ele já cumpriu, dos que contam hoje. Os do time não entram. */
export function placarDosGoals(goals: readonly Goal[], jogador: string, hoje: string): { feitos: number; total: number } {
  const dele = noPrazo(goals, hoje).filter((g) => g.jogador !== null && mesmoJogador(g.jogador, jogador));
  return { feitos: feitos(dele).length, total: dele.length };
}

/**
 * O quadro da Home: os abertos que contam hoje, o prazo mais perto primeiro, e quantos já passaram do prazo. `soDe`: null = os de todos
 * (Staff e administradores); senão só os do jogador da conta ("" = conta sem jogador) e os do time.
 */
export function goalsDoInicio(goals: readonly Goal[], soDe: string | null, hoje: string): { lista: Goal[]; atrasados: number } {
  const dela = abertos(soDe === null ? goals : goals.filter((g) => g.jogador === null || mesmoJogador(g.jogador, soDe)));
  return { lista: noPrazo(dela, hoje), atrasados: atrasados(dela, hoje).length };
}

/** Como uma conta aparece em "quem vê": o jogador dela ou, sem jogador, o nome. null = Staff e administradores, que já estão ditos em "Staff". */
export const nomeDePlayer = ({ papel, jogador, nome }: Pick<Pessoa, 'papel' | 'jogador' | 'nome'>): string | null => (daComissao(papel) ? null : (jogador ?? nome));

/** Quem vê um goal privado: a Staff, o jogador e o Player que criou, se não é ele mesmo. */
export const quemVePrivado = (jogador: string, criadorPlayer: string | null): string[] => ['Staff', jogador, ...(criadorPlayer && !mesmoJogador(criadorPlayer, jogador) ? [criadorPlayer] : [])];

/** O lado filtrado. Um goal dos dois lados vale nos dois. */
export const valeNoLado = (doGoal: LadoDoGoal, filtro: Lado | ''): boolean => filtro === '' || doGoal === 'ambos' || doGoal === filtro;

/** No filtro de jogadores (no endereço), o time todo. */
export const O_TIME = 'time';

export interface Coluna {
  nome: string;
  goals: Goal[];
}

export interface Quadro {
  /** Os goals do time; null = o bloco não aparece. */
  time: Goal[] | null;
  colunas: Coluna[];
}

/**
 * O quadro: os goals do time e uma coluna por jogador, na ordem da planilha, com o jogador da conta primeiro. Quem saiu da planilha
 * e ainda tem goal fica no fim.
 */
export function montarQuadro({ goals, nomes, meu, para }: { goals: readonly Goal[]; nomes: readonly string[]; meu: string | null; para: string }): Quadro {
  const todos = [...nomes];
  for (const { jogador } of goals) if (jogador !== null && !todos.some((n) => mesmoJogador(n, jogador))) todos.push(jogador);
  const primeiro = todos.filter((n) => meu !== null && mesmoJogador(n, meu));
  const ordem = [...primeiro, ...todos.filter((n) => !primeiro.includes(n))];
  const escolhidos = marcadasEm(para);
  const entra = (quem: string): boolean => escolhidos.length === 0 || escolhidos.some((e) => mesmoJogador(e, quem));
  return {
    time: entra(O_TIME) ? goals.filter((g) => g.jogador === null) : null,
    colunas: ordem.filter(entra).map((nome) => ({ nome, goals: goals.filter((g) => g.jogador !== null && mesmoJogador(g.jogador, nome)) })),
  };
}

export interface Pedaco {
  texto: string;
  /** O endereço, quando o pedaço é um link. */
  link?: string;
}

function ehEndereco(texto: string): boolean {
  try {
    return new URL(texto).hostname !== '';
  } catch {
    return false;
  }
}

/** O texto do goal em pedaços: só "https://..." vira link; o ponto ou a vírgula que fecha a frase fica de fora. */
export function pedacosDoTexto(texto: string): Pedaco[] {
  const pedacos: Pedaco[] = [];
  let ate = 0;
  for (const achado of texto.matchAll(/https:\/\/[^\s<>"]+/g)) {
    let link = achado[0].replace(/[.,;:!?'\u2026]+$/, '');
    // "(https://exemplo.com/a)" - o parêntese é da frase, a não ser que abra dentro do link
    if (link.endsWith(')') && !link.includes('(')) link = link.replace(/\)+[.,;:!?]*$/, '');
    if (!ehEndereco(link)) continue;
    if (achado.index > ate) pedacos.push({ texto: texto.slice(ate, achado.index) });
    pedacos.push({ texto: link, link });
    ate = achado.index + link.length;
  }
  if (ate < texto.length) pedacos.push({ texto: texto.slice(ate) });
  return pedacos;
}

/** O começo do texto do goal, numa linha só e sem cortar palavra, para dar nome aos botões dele. */
export function comecoDoTexto(texto: string, maximo = 40): string {
  const limpo = texto.trim().replace(/\s+/g, ' ');
  if (limpo.length <= maximo) return limpo;
  const corte = limpo.lastIndexOf(' ', maximo);
  return `${limpo.slice(0, corte > 0 ? corte : maximo)}\u2026`;
}

const MB = 1024 * 1024;

/** 1.4 MB, 320 KB: o tamanho de um arquivo, como os outros números do site (ponto na casa decimal). */
export function tamanhoEmPalavras(bytes: number): string {
  if (bytes >= 10 * MB) return `${Math.round(bytes / MB)} MB`;
  if (bytes >= MB) return `${(bytes / MB).toFixed(1).replace(/\.0$/, '')} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** A largura e a altura de uma imagem que cabe no limite, sem mudar a proporção. */
export function medidasQueCabem(largura: number, altura: number, maiorLado: number): { largura: number; altura: number } {
  const escala = Math.min(1, maiorLado / Math.max(largura, altura));
  return { largura: Math.max(1, Math.round(largura * escala)), altura: Math.max(1, Math.round(altura * escala)) };
}

/** O maior lado de uma imagem diminuída que ainda enche uma caixa (o que sobra é cortado): uma imagem alta fica com a largura da caixa. */
export const ladoQueCobre = (largura: number, altura: number, caixa: { largura: number; altura: number }): number =>
  Math.ceil(Math.max(largura, altura) * Math.min(1, Math.max(caixa.largura / largura, caixa.altura / altura)));

/** O que a janela de escolher arquivo mostra: "image/*" traria formatos que o site não aceita. */
export const ACEITOS: Readonly<Record<TipoDeAnexo, string>> = {
  imagem: 'image/jpeg,image/png,image/webp,image/gif',
  video: 'video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm',
  pdf: 'application/pdf,.pdf',
};
