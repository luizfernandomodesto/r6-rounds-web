/**
 * Tira da planilha o que uma pessoa não pode ver, antes de mandar. As linhas continuam no lugar (o número delas é o da planilha)
 * e os títulos também; só as células das colunas de fora ficam em branco. Coluna que o site não conhece só vai com a aba inteira.
 *
 * Três colunas servem para fazer conta mesmo sem aparecer, então vão trocadas em vez de em branco: o link (liga a kill ao round)
 * com um vídeo inventado, o mesmo nas duas abas; o nome de quem fez o primeiro duelo com um nome só para todos; e o nome do
 * adversário com um apelido, o mesmo para o mesmo nome.
 */
import { chaveDoTitulo } from './colunas';
import type { NomeDaTabela, Remessa, TabelaCrua } from './contrato';
import { videoDoLink } from './painel/src/analises/selecao.ts';
import { jogadoresDosTitulos } from './painel/src/leitura.ts';
import { type Parte, PARTES } from './visao';

/** Pelo título (sem acento, espaço nem maiúscula), a parte a que a coluna pertence. */
type Regra = readonly [RegExp, Parte];

const DOS_ROUNDS: readonly Regra[] = [
  [/^(teamname|team|adversario|nomedotime|roundnumber|round|numerodoround|tier|map|mapa|bomb|bombsite|side|lado|worl|wl|resultado|date|data)$/, 'rounds'],
  [/^(strat|strategy|tatica|estrategia)$/, 'rounds.strat'],
  [/^(opkoropd|opkopd|opkouopd)$/, 'rounds.duelo'],
  [/^(player|nome|jogador)$/, 'rounds.duelista'],
  [/^(roundurl|url|linkdoround)$/, 'rounds.video'],
  [/^ban[123]./, 'rounds.bans'],
  [/.(kills|died|morreu|mortes)$/, 'rounds.kills'],
  [/.objec?ti(ve|vo)$/, 'rounds.objetivos'],
  [/.1vx$/, 'rounds.umContraX'],
  [/.op$/, 'rounds.operadores'],
];

const DOS_EVENTOS: readonly Regra[] = [
  [
    /^(date|data|day|team|teamname|adversario|map|mapa|round|roundnumber|side|lado|worl|wl|resultado|bomb|bombsite|player|jogador|nome|event|evento|clock|relogio|postplant|posplant|link|roundurl|url)$/,
    'eventos',
  ],
  [/^(opponent|oponente)$/, 'eventos.oponente'],
];

const DOS_SCRIMS: readonly Regra[] = [
  [/^(day|date|dia|data|team|teamname|adversario|opponent|tier|map|mapa|atk|attack|ataque|def|defense|defesa|result|resultado)$/, 'scrims'],
  [/.bans?$/, 'scrims.bans'],
  [/^(vodlink|vod|linkdovod)$/, 'scrims.video'],
];

const REGRAS: Record<NomeDaTabela, readonly Regra[]> = { mapas: DOS_SCRIMS, rounds: DOS_ROUNDS, eventos: DOS_EVENTOS };
const E_LINK = /^(link|roundurl|url|linkdoround)$/;
const INTEIRA: Partial<Record<NomeDaTabela, Parte>> = { rounds: 'rounds.tudo', eventos: 'eventos.tudo' };

/**
 * A parte de cada coluna; null = coluna que o site não conhece. Na Homepage os bans andam de 2 em 2 colunas, com o ícone entre
 * elas e o título só na primeira: coluna sem título depois de uma de bans é de bans também.
 */
export function partesDasColunas(nome: NomeDaTabela, titulos: readonly string[]): (Parte | null)[] {
  let anterior: Parte | null = null;
  return titulos.map((titulo) => {
    const chave = chaveDoTitulo(titulo);
    if (chave === '') return nome === 'mapas' && anterior === 'scrims.bans' ? anterior : null;
    anterior = REGRAS[nome].find(([regra]) => regra.test(chave))?.[1] ?? null;
    return anterior;
  });
}

type Troca = (celula: string) => string;
const igual: Troca = (celula) => celula;

/** Troca cada vídeo por um número, sempre o mesmo para o mesmo vídeo. O segundo fica: é ele que diz de que round é a kill. */
function trocarVideos(): Troca {
  const numeros = new Map<string, string>();
  return (celula) => {
    const link = celula.trim();
    if (link === '') return '';
    const video = videoDoLink(link);
    const de = video?.video ?? link;
    const numero = numeros.get(de) ?? String(numeros.size + 1).padStart(5, '0');
    numeros.set(de, numero);
    return video ? `https://www.youtube.com/watch?v=video_${numero}&t=${video.t}s` : `https://link.invalid/${numero}`;
  };
}

/** Todo jogador vira o primeiro da planilha. O que não é nome de jogador ("Not in the VOD") fica; nome que ninguém conhece vira "?". */
function trocarNomes(titulos: readonly string[]): Troca {
  const { primeiro, quem } = jogadoresDosTitulos([...titulos]);
  return (celula) => {
    const nome = celula.trim();
    if (nome === '' || /^not (in the vod|played)$/i.test(nome)) return nome;
    return quem(nome) === null ? '?' : primeiro;
  };
}

/** Cada adversário vira um apelido. O que não é nome ("?" e "TK", o companheiro que matou) fica como está. */
function trocarOponentes(): Troca {
  const apelidos = new Map<string, string>();
  return (celula) => {
    const nome = celula.trim();
    if (nome === '' || nome === '?' || /^tk$/i.test(nome)) return nome;
    const de = nome.toLowerCase();
    const apelido = apelidos.get(de) ?? `adversario_${apelidos.size + 1}`;
    apelidos.set(de, apelido);
    return apelido;
  };
}

function cortarTabela(nome: NomeDaTabela, tabela: TabelaCrua, partes: ReadonlySet<Parte>, trocarLink: Troca | null): TabelaCrua {
  const [titulos, ...resto] = tabela.linhas;
  const inteira = INTEIRA[nome];
  if (!titulos || (inteira && partes.has(inteira))) return tabela;
  const como = partesDasColunas(nome, titulos).map((p, i): Troca | null => {
    if (trocarLink && nome !== 'mapas' && E_LINK.test(chaveDoTitulo(titulos[i]!))) return partes.has('eventos') ? trocarLink : null;
    if (p !== null && partes.has(p)) return igual;
    if (p === 'rounds.duelista' && partes.has('rounds.temDuelista')) return trocarNomes(titulos);
    return p === 'eventos.oponente' && partes.has('eventos.mesmoOponente') ? trocarOponentes() : null;
  });
  if (!como.some(Boolean)) return { primeiraLinha: tabela.primeiraLinha, linhas: [titulos] };
  return { primeiraLinha: tabela.primeiraLinha, linhas: [titulos, ...resto.map((l) => l.map((celula, i) => como[i]?.(celula) ?? ''))] };
}

export function cortarRemessa(remessa: Remessa, partes: ReadonlySet<Parte>): Remessa {
  const { mapas, rounds, eventos } = remessa.tabelas;
  // ou os links de verdade vão nas duas abas, ou os trocados nas duas: com um de cada, a kill não acharia o round
  const trocarLink = partes.has('rounds.video') ? null : trocarVideos();
  const cortar = (nome: NomeDaTabela, tabela: TabelaCrua) => cortarTabela(nome, tabela, partes, trocarLink);
  return { ...remessa, tabelas: { mapas: cortar('mapas', mapas), rounds: cortar('rounds', rounds), eventos: cortar('eventos', eventos) } };
}

/** O nome curto de um corte, para juntar à versão dos dados: cortes iguais têm o mesmo. '' = a remessa vai inteira. */
export function nomeDoCorte(partes: ReadonlySet<Parte>): string {
  const falta = PARTES.filter((p) => !partes.has(p));
  return falta.length ? falta.map((p) => PARTES.indexOf(p).toString(36)).join('') : '';
}
