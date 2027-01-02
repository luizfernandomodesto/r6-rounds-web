/**
 * O card de um scrim: o que a linha da busca de VODs já tem, arrumado por time. Só os dados; quem desenha é desenho.ts.
 * Ataque e defesa são sempre os do próprio time: enquanto um ataca o outro defende, então o ataque do adversário é a nossa metade de
 * defesa, no placar e nos bans.
 */
import { type Dados, diaISO, type Lado, type MapaJogado, roundsDeCadaMapa } from '../../../../shared/painel/src/index.ts';
import type { LogoEnviada } from '../../../../shared/times';
import { logoCompleta } from '../../componentes/times';
import { MARCA } from '../../planilha/nomes';
import type { Lingua } from '../../textos/tipos';

type Resultado = NonNullable<MapaJogado['resultado']>;

export interface BansDoCard {
  /** O que o time fazia quando baniu. Quem ataca bane defensores, e quem defende, atacantes. */
  lado: Lado;
  /** Só os que existem, na ordem em que saíram; "?" = houve ban, e ninguém viu qual. */
  bans: readonly string[];
}

export interface TimeDoCard {
  nome: string;
  /** A do fundo escuro: o card é escuro nos dois temas. */
  logo: string;
  /** null = sem o placar das duas metades não há total nem resultado. */
  total: number | null;
  resultado: Resultado | null;
  /** Os rounds de cada lado; null = a planilha não tem o placar desta metade. */
  atk: number | null;
  def: number | null;
  /** O lado do 1º tempo; null = não dá para saber. */
  comecou: Lado | null;
  /** As duas metades, na ordem em que foram jogadas; sem saber o começo, a de ataque e a de defesa. */
  bans: readonly [BansDoCard, BansDoCard];
}

export interface Card {
  nos: TimeDoCard;
  eles: TimeDoCard;
}

const DO_OUTRO = { W: 'L', L: 'W', T: 'T' } as const;

/** Os bans de cada metade saem nos três primeiros rounds dela. */
const ROUNDS_DOS_BANS = 3;

/**
 * O lado em que o nosso time começou. A tabela de scrims não diz: sai dos primeiros rounds do mapa, na aba dos rounds. null = o mapa não tem
 * esses rounds, eles não concordam, ou não dá para saber de qual de dois mapas iguais no mesmo dia eles são.
 */
export function ladoDoComeco(dados: Dados, jogo: MapaJogado): Lado | null {
  const porMapa = roundsDeCadaMapa(dados);
  const chave = (m: Pick<MapaJogado, 'dia' | 'adversario' | 'mapa'>) => `${m.dia}|${m.adversario}|${m.mapa}`.toLowerCase();
  const iguais = dados.mapas.flatMap((m, i) => (chave(m) === chave(jogo) ? [{ linha: m.linha, rounds: porMapa[i]! }] : []));
  const ligados = iguais.reduce((soma, m) => soma + m.rounds.length, 0);
  if (iguais.some((m) => m.rounds.length === 0) || ligados !== dados.rounds.filter((r) => chave(r) === chave(jogo)).length) return null;
  const lados = new Set<Lado>();
  for (const i of iguais.find((m) => m.linha === jogo.linha)?.rounds ?? []) {
    const { numero, lado } = dados.rounds[i]!;
    if (lado && numero !== null && numero >= 1 && numero <= ROUNDS_DOS_BANS) lados.add(lado);
  }
  return lados.size === 1 ? [...lados][0]! : null;
}

/** O outro lado: o dos adversários, e o dos operadores que um time bane. */
export const CONTRARIO = { atk: 'def', def: 'atk' } as const;
/** A vaga vazia e a marcada com "-" (o time não baniu) não são bans. */
const queExistem = (bans: readonly string[]): string[] => bans.filter((b) => b !== '' && b !== '-');

function naOrdem(comecou: Lado | null, atk: readonly string[], def: readonly string[]): TimeDoCard['bans'] {
  const [ataque, defesa] = [{ lado: 'atk', bans: queExistem(atk) }, { lado: 'def', bans: queExistem(def) }] as const;
  return comecou === 'def' ? [defesa, ataque] : [ataque, defesa];
}

/** `comecou` é o nosso lado no 1º tempo (ladoDoComeco). `nome` é o que o site mostra para o adversário (useTeamDisplayName). */
export function montarCard(jogo: MapaJogado, comecou: Lado | null, nome: string, enviadas: ReadonlyMap<string, LogoEnviada>): Card {
  const { atk, def, resultado, bansAtk, bansDef } = jogo;
  const total = (de: 'nos' | 'eles') => (atk && def ? atk[de] + def[de] : null);
  const delesComecaram = comecou && CONTRARIO[comecou];
  return {
    nos: {
      nome: MARCA.time,
      logo: '/marca/100t-escuro.webp',
      total: total('nos'),
      resultado,
      atk: atk?.nos ?? null,
      def: def?.nos ?? null,
      comecou,
      bans: naOrdem(comecou, bansAtk.nossos, bansDef.nossos),
    },
    eles: {
      nome,
      logo: logoCompleta(jogo.adversario, enviadas).escuro,
      total: total('eles'),
      resultado: resultado && DO_OUTRO[resultado],
      atk: def?.eles ?? null,
      def: atk?.eles ?? null,
      comecou: delesComecaram,
      bans: naOrdem(delesComecaram, bansDef.deles, bansAtk.deles),
    },
  };
}

/** "January 5, 2031" ou "5 de janeiro de 2031". */
export const diaPorExtenso = (dia: number, lingua: Lingua): string =>
  new Intl.DateTimeFormat(lingua === 'pt' ? 'pt-BR' : 'en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${diaISO(dia)}T00:00:00Z`));
