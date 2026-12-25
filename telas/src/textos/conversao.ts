import type { Texto } from './tipos';

/**
 * As duas contas do OPK, com os nomes do analista (iguais nas duas línguas, como KOST e winrate). Cada conta tem um nome só no site inteiro:
 *  - OPK Conversion: dos primeiros duelos (OPK + OPD), quantos foram ganhos;
 *  - OPK Round Conversion: dos rounds com o OPK do jogador, quantos o time ganhou.
 * As linhas "Conta", "Exemplo" e "Outra" são o balão de cada título (`componentes/TituloExplicado.tsx`). O exemplo é o mesmo jogador nas duas:
 * 6 OPK, 4 OPD e 3 rounds ganhos, para a diferença aparecer nos números.
 */
export const conversao = {
  deOpk: { en: 'OPK Conversion', pt: 'OPK Conversion' },
  deOpkCurta: { en: 'OPK Conv.', pt: 'OPK Conv.' },
  deOpkCom: { en: 'OPK Conversion {pct} ({n})', pt: 'OPK Conversion {pct} ({n})' },
  deDuelos: { en: '{w} of {n} first duels won', pt: '{w} de {n} primeiros duelos ganhos' },
  deOpkConta: {
    en: 'First duels won (OPK), divided by first duels won plus lost (OPK\u00a0+\u00a0OPD).',
    pt: 'Primeiros duelos ganhos (OPK), divididos pelos ganhos mais os perdidos (OPK\u00a0+\u00a0OPD).',
  },
  deOpkExemplo: { en: 'Example: 6 OPK and 4 OPD, 6 of 10 = 60%.', pt: 'Exemplo: 6 OPK e 4 OPD, 6 de 10 = 60%.' },
  deOpkOutra: { en: 'It counts duels. OPK Round Conversion counts rounds.', pt: 'Conta duelos. A OPK Round Conversion conta rounds.' },

  deRound: { en: 'OPK Round Conversion', pt: 'OPK Round Conversion' },
  deRoundCurta: { en: 'OPK Round Conv.', pt: 'OPK Round Conv.' },
  deRounds: { en: '{w} of {n} rounds won', pt: '{w} de {n} rounds ganhos' },
  deRoundConta: {
    en: 'Rounds won when the player gets the OPK, divided by all rounds with an OPK by the player.',
    pt: 'Rounds ganhos quando o OPK é do jogador, divididos por todos os rounds com OPK dele.',
  },
  deRoundExemplo: { en: 'Example: 6 OPK and 3 rounds won, 3 of 6 = 50%.', pt: 'Exemplo: 6 OPK e 3 rounds ganhos, 3 de 6 = 50%.' },
  deRoundOutra: { en: 'It counts rounds. OPK Conversion counts duels.', pt: 'Conta rounds. A OPK Conversion conta duelos.' },
} satisfies Record<string, Texto>;
