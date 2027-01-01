/**
 * O card de um scrim: o que a linha da busca de VODs já tem, arrumado por time. Só os dados; quem desenha é desenho.ts.
 * Ataque e defesa são sempre os do próprio time: enquanto um ataca o outro defende, então o ataque do adversário é a nossa metade de
 * defesa, no placar e nos bans.
 */
import { diaISO, type MapaJogado } from '../../../../shared/painel/src/index.ts';
import type { LogoEnviada } from '../../../../shared/times';
import { logoCompleta } from '../../componentes/times';
import { MARCA } from '../../planilha/nomes';
import type { Lingua } from '../../textos/tipos';

type Resultado = NonNullable<MapaJogado['resultado']>;

export interface MetadeDoCard {
  /** null = a planilha não tem o placar desta metade. */
  rounds: number | null;
  /** Um por vaga, na ordem da planilha; '' = vaga sem nada escrito. */
  bans: readonly string[];
}

export interface TimeDoCard {
  nome: string;
  /** A do fundo escuro: o card é escuro nos dois temas. */
  logo: string;
  /** null = sem o placar das duas metades não há total nem resultado. */
  total: number | null;
  resultado: Resultado | null;
  atk: MetadeDoCard;
  def: MetadeDoCard;
}

export interface Card {
  nos: TimeDoCard;
  eles: TimeDoCard;
}

const DO_OUTRO = { W: 'L', L: 'W', T: 'T' } as const;

/** `nome` é o que o site mostra para o adversário (useTeamDisplayName). */
export function montarCard(jogo: MapaJogado, nome: string, enviadas: ReadonlyMap<string, LogoEnviada>): Card {
  const { atk, def, resultado, bansAtk, bansDef } = jogo;
  const total = (de: 'nos' | 'eles') => (atk && def ? atk[de] + def[de] : null);
  return {
    nos: {
      nome: MARCA.time,
      logo: '/marca/100t-escuro.webp',
      total: total('nos'),
      resultado,
      atk: { rounds: atk?.nos ?? null, bans: bansAtk.nossos },
      def: { rounds: def?.nos ?? null, bans: bansDef.nossos },
    },
    eles: {
      nome,
      logo: logoCompleta(jogo.adversario, enviadas).escuro,
      total: total('eles'),
      resultado: resultado && DO_OUTRO[resultado],
      atk: { rounds: def?.eles ?? null, bans: bansDef.deles },
      def: { rounds: atk?.eles ?? null, bans: bansAtk.deles },
    },
  };
}

/** "January 5, 2031" ou "5 de janeiro de 2031". */
export const diaPorExtenso = (dia: number, lingua: Lingua): string =>
  new Intl.DateTimeFormat(lingua === 'pt' ? 'pt-BR' : 'en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${diaISO(dia)}T00:00:00Z`));
