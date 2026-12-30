import { describe, expect, it } from 'vitest';
import { LOGO_GENERICA, logoCompleta, logoDoTime } from './times';

const NENHUMA = new Map();

describe('a logo de um time nos dois modos', () => {
  it('sem nada enviado, a que vem com o site (com a versão escura, se há) ou o escudo do jogo', () => {
    expect(logoCompleta('Araras FC', NENHUMA)).toEqual({ claro: LOGO_GENERICA, escuro: LOGO_GENERICA, generica: true });
    const dz = logoCompleta('DarkZero AC', NENHUMA);
    expect(dz).toMatchObject({ claro: logoDoTime('DZ'), generica: false });
  });

  it('com uma enviada, ela vale nos dois modos, no lugar da que vem com o site; com duas, cada uma no seu', () => {
    expect(logoCompleta('DZ', new Map([['dz', { escuro: 'data:e' }]]))).toEqual({ claro: 'data:e', escuro: 'data:e', generica: false });
    expect(logoCompleta('araras f.c.', new Map([['ararasfc', { claro: 'data:c', escuro: 'data:e' }]]))).toEqual({ claro: 'data:c', escuro: 'data:e', generica: false });
  });

  it('o time de base usa a dele, senão a do principal', () => {
    const doPrincipal = { claro: 'data:p' };
    expect(logoCompleta('Araras AC', new Map([['araras', doPrincipal]])).claro).toBe('data:p');
    expect(logoCompleta('Araras AC', new Map([['araras', doPrincipal], ['araras-academy', { claro: 'data:b' }]])).claro).toBe('data:b');
    expect(logoCompleta('Araras', new Map([['araras-academy', { claro: 'data:b' }]])).generica).toBe(true);
  });
});
