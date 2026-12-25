import { describe, expect, it } from 'vitest';
import { conversaoDeOpk } from '../../../shared/painel/src/index.ts';
import { porCento } from '../nucleo/formatos';
import { conversao as C } from '../textos/conversao';

/** O que está escrito no balão de cada uma das duas contas do OPK. */
describe('a explicação das duas contas do OPK', () => {
  it.each(['en', 'pt'] as const)('%s: os exemplos são o mesmo jogador, e a conta deles fecha', (lingua) => {
    const numeros = (texto: string) => texto.match(/\d+/g)!.map(Number);
    const [opk, opd, ganhos, duelos, pct] = numeros(C.deOpkExemplo[lingua]) as [number, number, number, number, number];
    expect([ganhos, duelos]).toEqual([opk, opk + opd]);
    expect(C.deOpkExemplo[lingua]).toContain(`= ${porCento(conversaoDeOpk({ opk, opd })!, 0, lingua)}`);
    const [opkDoRound, vitorias, w, n, pctDoRound] = numeros(C.deRoundExemplo[lingua]) as [number, number, number, number, number];
    expect([opkDoRound, w, n]).toEqual([opk, vitorias, opk]);
    expect(C.deRoundExemplo[lingua]).toContain(`= ${porCento(w / n, 0, lingua)}`);
    // os dois resultados são diferentes: é o que mostra que não são a mesma conta
    expect(pct).not.toBe(pctDoRound);
  });

  it('cada uma diz a diferença para a outra pelo nome, igual nas duas línguas', () => {
    expect([C.deOpk.pt, C.deRound.pt]).toEqual([C.deOpk.en, C.deRound.en]);
    for (const lingua of ['en', 'pt'] as const) {
      expect(C.deOpkOutra[lingua]).toContain(C.deRound[lingua]);
      expect(C.deRoundOutra[lingua]).toContain(C.deOpk[lingua]);
      expect(C.deOpkConta[lingua]).toContain('(OPK\u00a0+\u00a0OPD)');
    }
  });
});
