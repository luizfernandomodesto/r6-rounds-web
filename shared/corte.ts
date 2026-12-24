/**
 * Tira da planilha o que uma pessoa não pode ver, antes de mandar. As linhas continuam no lugar (o número delas é o da planilha)
 * e os títulos também; só as células das colunas de fora ficam em branco. Coluna que o site não conhece só vai com a aba inteira.
 */
import { chaveDoTitulo } from './colunas';
import type { NomeDaTabela, Remessa, TabelaCrua } from './contrato';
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
    /^(date|data|day|team|teamname|adversario|map|mapa|round|roundnumber|side|lado|worl|wl|resultado|bomb|bombsite|player|jogador|nome|event|evento|clock|relogio|postplant|posplant|link|roundurl|url|opponent|oponente)$/,
    'eventos',
  ],
];

const DOS_SCRIMS: readonly Regra[] = [
  [/^(day|date|dia|data|team|teamname|adversario|opponent|tier|map|mapa|atk|attack|ataque|def|defense|defesa|result|resultado)$/, 'scrims'],
  [/.bans?$/, 'scrims.bans'],
  [/^(vodlink|vod|linkdovod)$/, 'scrims.video'],
];

const REGRAS: Record<NomeDaTabela, readonly Regra[]> = { mapas: DOS_SCRIMS, rounds: DOS_ROUNDS, eventos: DOS_EVENTOS };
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

function cortarTabela(nome: NomeDaTabela, tabela: TabelaCrua, partes: ReadonlySet<Parte>): TabelaCrua {
  const [titulos, ...resto] = tabela.linhas;
  const inteira = INTEIRA[nome];
  if (!titulos || (inteira && partes.has(inteira))) return tabela;
  const vai = partesDasColunas(nome, titulos).map((p) => p !== null && partes.has(p));
  if (!vai.includes(true)) return { primeiraLinha: tabela.primeiraLinha, linhas: [titulos] };
  return { primeiraLinha: tabela.primeiraLinha, linhas: [titulos, ...resto.map((l) => l.map((celula, i) => (vai[i] ? celula : '')))] };
}

export function cortarRemessa(remessa: Remessa, partes: ReadonlySet<Parte>): Remessa {
  const { mapas, rounds, eventos } = remessa.tabelas;
  return {
    ...remessa,
    tabelas: { mapas: cortarTabela('mapas', mapas, partes), rounds: cortarTabela('rounds', rounds, partes), eventos: cortarTabela('eventos', eventos, partes) },
  };
}

/** O nome curto de um corte, para juntar à versão dos dados: cortes iguais têm o mesmo. '' = a remessa vai inteira. */
export function nomeDoCorte(partes: ReadonlySet<Parte>): string {
  const falta = PARTES.filter((p) => !partes.has(p));
  return falta.length ? falta.map((p) => PARTES.indexOf(p).toString(36)).join('') : '';
}
