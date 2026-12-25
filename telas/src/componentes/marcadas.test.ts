import { describe, expect, it } from 'vitest';
import { comOuSem, estaMarcada, marcadasEm } from './marcadas';

const LISTA = ['(Bank) Basement', '(Bank) CEO', '(Bank) Open Area'];

describe('as opções marcadas no endereço', () => {
  it('separadas por vírgula; espaço e vírgula a mais não contam', () => {
    expect(marcadasEm('')).toEqual([]);
    expect(marcadasEm('(Bank) CEO')).toEqual(['(Bank) CEO']);
    expect(marcadasEm(' (Bank) CEO ,, (Bank) Open Area,')).toEqual(['(Bank) CEO', '(Bank) Open Area']);
    expect(estaMarcada('(bank) ceo', '(Bank) CEO')).toBe(true);
    expect(estaMarcada('(Bank) CEO', '(Bank) Open Area')).toBe(false);
  });

  it('marcar e desmarcar deixam as outras como estão, na ordem da lista', () => {
    expect(comOuSem('', '(Bank) CEO', LISTA)).toBe('(Bank) CEO');
    expect(comOuSem('(Bank) Open Area,(Bank) CEO', '(Bank) Basement', LISTA)).toBe('(Bank) Basement,(Bank) CEO,(Bank) Open Area');
    expect(comOuSem('(bank) ceo,(Bank) Open Area', '(Bank) CEO', LISTA)).toBe('(Bank) Open Area');
    expect(comOuSem('(Bank) CEO', '(Bank) CEO', LISTA)).toBe('');
  });
});
