import { describe, expect, it } from 'vitest';
import { conversao as C } from '../textos/conversao';

/** O que está escrito no balão de cada uma das duas contas do OPK. */
describe('a explicação das duas contas do OPK', () => {
  it('os nomes são iguais nas duas línguas, e cada explicação é uma frase só, sem número de exemplo', () => {
    expect([C.deOpk.pt, C.deRound.pt]).toEqual([C.deOpk.en, C.deRound.en]);
    for (const lingua of ['en', 'pt'] as const) {
      for (const explica of [C.deOpkExplica, C.deRoundExplica, C.winrateComOpdExplica]) expect(explica[lingua]).toMatch(/^[^.\d]+\.$/);
      expect(C.deOpkExplica[lingua]).toContain('(OPK\u00a0+\u00a0OPD)');
    }
  });
});
