import { describe, expect, it } from 'vitest';
import { escreverOrdem, lerOrdem, ordenarLinhas, proximoSentido } from './ordem';

const PADRAO = { id: 'vezes', sentido: 'descending' } as const;

describe('a ordem de uma tabela', () => {
  it('vai para o endereço e volta igual', () => {
    for (const sentido of ['ascending', 'descending'] as const) expect(lerOrdem(escreverOrdem({ id: 'winrate', sentido }), ['vezes', 'winrate'], PADRAO)).toEqual({ id: 'winrate', sentido });
  });

  it('coluna que não existe, ou nada, é a ordem de sempre', () => {
    expect(lerOrdem('', ['vezes'], PADRAO)).toEqual(PADRAO);
    expect(lerOrdem('outra.asc', ['vezes'], PADRAO)).toEqual(PADRAO);
  });

  it('o primeiro toque: texto de A a Z, número do maior para o menor; o segundo inverte', () => {
    expect(proximoSentido(null, 'mapa', true)).toBe('ascending');
    expect(proximoSentido(PADRAO, 'winrate', false)).toBe('descending');
    expect(proximoSentido(PADRAO, 'vezes', false)).toBe('ascending');
    expect(ordenarLinhas([1, 3, 2], (n) => n, 'descending')).toEqual([3, 2, 1]);
  });
});
