import type { Texto } from './tipos';

/**
 * As duas contas do OPK, com os nomes do analista (iguais nas duas línguas, como KOST e winrate). Cada conta tem um nome só no site inteiro:
 *  - OPK Conversion: dos primeiros duelos (OPK + OPD), quantos foram ganhos;
 *  - OPK Round Conversion: dos rounds com o OPK do jogador, quantos o time ganhou.
 */
export const conversao = {
  deOpk: { en: 'OPK Conversion', pt: 'OPK Conversion' },
  deOpkCom: { en: 'OPK Conversion {pct} ({n})', pt: 'OPK Conversion {pct} ({n})' },
  deDuelos: { en: '{w} of {n} first duels won', pt: '{w} de {n} primeiros duelos ganhos' },

  deRound: { en: 'OPK Round Conversion', pt: 'OPK Round Conversion' },
  deRoundCurta: { en: 'OPK Round Conv.', pt: 'OPK Round Conv.' },
  deRoundQuer: { en: 'OPK Round Conversion: rounds won when the player gets the OPK', pt: 'OPK Round Conversion: rounds ganhos quando o OPK é do jogador' },
  deRounds: { en: '{w} of {n} rounds won', pt: '{w} de {n} rounds ganhos' },
} satisfies Record<string, Texto>;
