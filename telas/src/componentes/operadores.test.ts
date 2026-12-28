import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { logoDoOperador, SIGLAS } from './operadores';

const existe = (caminho: string) => existsSync(new URL(`../../public${caminho}`, import.meta.url));

describe('as logos dos operadores', () => {
  it.each(['atk', 'def'] as const)('%s: toda sigla tem o seu arquivo', (lado) => {
    for (const sigla of SIGLAS[lado]) {
      const logo = logoDoOperador(sigla, lado);
      expect(logo, sigla).not.toBeNull();
      expect(existe(logo!), logo!).toBe(true);
    }
  });

  it('aceita maiúscula e espaço, e SEN depende do lado', () => {
    expect(logoDoOperador(' AZA ', 'def')).toBe('/operadores/azami.svg');
    expect(logoDoOperador('sen', 'atk')).toBe('/operadores/sens.svg');
    expect(logoDoOperador('SEN', 'def')).toBe('/operadores/sentry.webp');
    // como a planilha escreve
    for (const lado of ['atk', 'def'] as const) expect(logoDoOperador('SENT', lado)).toBe('/operadores/sentry.webp');
  });

  it('sigla do outro lado ainda acha a logo; sigla desconhecida não', () => {
    expect(logoDoOperador('mir', 'atk')).toBe('/operadores/mira.svg');
    expect(logoDoOperador('xyz', 'atk')).toBeNull();
    expect(logoDoOperador('?', 'def')).toBeNull();
  });
});
