import type { Texto } from './tipos';

/**
 * As duas contas do OPK, com os nomes do analista (iguais nas duas línguas, como KOST e winrate). Cada conta tem um nome só no site inteiro:
 *  - OPK Conversion: dos primeiros duelos (OPK + OPD), quantos foram ganhos;
 *  - OPK Round Conversion: dos rounds com o OPK do jogador, quantos o time ganhou. Na tela de um jogador ela se chama Winrate With OPK, ao
 *    lado do Winrate With OPD (a mesma conta com o OPD dele), como em Maps: foi assim que o analista pediu as duas tags.
 * "Explica" é o balão de cada título (`componentes/TituloExplicado.tsx`): só o que a conta é, numa frase, sem exemplo.
 */
export const conversao = {
  deOpk: { en: 'OPK Conversion', pt: 'OPK Conversion' },
  deOpkCurta: { en: 'OPK Conv.', pt: 'OPK Conv.' },
  deDuelos: { en: '{w} of {n} first duels won', pt: '{w} de {n} primeiros duelos ganhos' },
  deDuelosCurto: { en: '{w} of {n} duels', pt: '{w} de {n} duelos' },
  deOpkExplica: {
    en: 'Percentage of first duels (OPK\u00a0+\u00a0OPD) won.',
    pt: 'Porcentagem dos primeiros duelos (OPK\u00a0+\u00a0OPD) que foram ganhos.',
  },

  deRound: { en: 'OPK Round Conversion', pt: 'OPK Round Conversion' },
  deRoundCurta: { en: 'OPK Round Conv.', pt: 'OPK Round Conv.' },
  deRounds: { en: '{w} of {n} rounds won', pt: '{w} de {n} rounds ganhos' },
  deRoundExplica: {
    en: 'Percentage of rounds the team won when the player got the OPK.',
    pt: 'Porcentagem dos rounds que o time ganhou quando o jogador pegou o OPK.',
  },

  winrateComOpk: { en: 'Winrate With\u00a0OPK', pt: 'Winrate Com\u00a0OPK' },
  winrateComOpd: { en: 'Winrate With\u00a0OPD', pt: 'Winrate Com\u00a0OPD' },
  winrateComOpdExplica: {
    en: 'Percentage of rounds the team won when the player had the first death (OPD).',
    pt: 'Porcentagem dos rounds que o time ganhou quando o jogador sofreu a primeira morte (OPD).',
  },
} satisfies Record<string, Texto>;
