import { describe, expect, it } from 'vitest';
import { escreverOrdem, lerOrdem, ordenarLinhas, proximaOrdem, proximoSentido } from './ordem';

const PADRAO = { id: 'vezes', sentido: 'descending' } as const;

describe('a ordem de uma tabela', () => {
  it('vai para o endereço e volta igual', () => {
    for (const sentido of ['ascending', 'descending'] as const) expect(lerOrdem(escreverOrdem({ id: 'winrate', sentido }), ['vezes', 'winrate'], PADRAO)).toEqual({ id: 'winrate', sentido });
  });

  it('coluna que não existe, ou nada, é a ordem de sempre', () => {
    expect(lerOrdem('', ['vezes'], PADRAO)).toEqual(PADRAO);
    expect(lerOrdem('outra.asc', ['vezes'], PADRAO)).toEqual(PADRAO);
    expect(lerOrdem('outra.asc', ['vezes'], null)).toBeNull();
  });

  it('o primeiro toque: texto de A a Z, número do maior para o menor; o segundo inverte', () => {
    expect(proximoSentido(null, 'mapa', true)).toBe('ascending');
    expect(proximoSentido(PADRAO, 'winrate', false)).toBe('descending');
    expect(proximoSentido(PADRAO, 'vezes', false)).toBe('ascending');
    expect(ordenarLinhas([1, 3, 2], (n) => n, 'descending')).toEqual([3, 2, 1]);
  });

  it('na lista que começa sem coluna escolhida, o terceiro toque volta para a ordem do começo', () => {
    const numero = proximaOrdem(null, 'atk', false);
    expect(numero).toEqual({ id: 'atk', sentido: 'descending' });
    expect(proximaOrdem(numero, 'atk', false)).toEqual({ id: 'atk', sentido: 'ascending' });
    expect(proximaOrdem({ id: 'atk', sentido: 'ascending' }, 'atk', false)).toBeNull();
    const texto = proximaOrdem(numero, 'bomb', true);
    expect(texto).toEqual({ id: 'bomb', sentido: 'ascending' });
    expect(proximaOrdem({ id: 'bomb', sentido: 'descending' }, 'bomb', true)).toBeNull();
  });
});
