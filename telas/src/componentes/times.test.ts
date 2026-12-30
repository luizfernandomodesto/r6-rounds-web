import { describe, expect, it } from 'vitest';
import { LOGO_GENERICA, logoCompleta } from './times';

const NENHUMA = new Map();

describe('a logo de um time nos dois modos', () => {
  it('sem nada enviado, a que vem com o site (com a versão escura, se há) ou o escudo do jogo', () => {
    expect(logoCompleta('Araras FC', NENHUMA)).toEqual({ claro: LOGO_GENERICA, escuro: LOGO_GENERICA, generica: true });
    expect(logoCompleta('DarkZero AC', NENHUMA)).toEqual({ claro: '/times/dz.webp', escuro: '/times/dz-escuro.webp', generica: false });
  });

  it('num time sem logo, uma enviada vale nos dois modos; com duas, cada uma no seu', () => {
    for (const uma of [{ claro: 'data:u' }, { escuro: 'data:u' }]) expect(logoCompleta('Araras', new Map([['araras', uma]]))).toEqual({ claro: 'data:u', escuro: 'data:u', generica: false });
    expect(logoCompleta('araras f.c.', new Map([['ararasfc', { claro: 'data:c', escuro: 'data:e' }]]))).toEqual({ claro: 'data:c', escuro: 'data:e', generica: false });
  });

  it('num time com logo do site, a enviada entra só no modo dela', () => {
    const doSite = logoCompleta('DZ', NENHUMA);
    expect(doSite.claro).not.toBe(doSite.escuro);
    expect(logoCompleta('DZ', new Map([['dz', { escuro: 'data:e' }]]))).toEqual({ ...doSite, escuro: 'data:e' });
    expect(logoCompleta('DZ', new Map([['dz', { claro: 'data:c' }]]))).toEqual({ ...doSite, claro: 'data:c' });
    // a de base com uma só dela não fica com a do principal no outro modo
    expect(logoCompleta('DZ AC', new Map([['dz-academy', { claro: 'data:b' }]]))).toEqual({ claro: 'data:b', escuro: 'data:b', generica: false });
    expect(logoCompleta('DZ AC', new Map([['dz', { escuro: 'data:e' }]]))).toEqual({ ...doSite, escuro: 'data:e' });
  });

  it('o time de base usa a dele, senão a do principal', () => {
    const doPrincipal = { claro: 'data:p' };
    expect(logoCompleta('Araras AC', new Map([['araras', doPrincipal]])).claro).toBe('data:p');
    expect(logoCompleta('Araras AC', new Map([['araras', doPrincipal], ['araras-academy', { claro: 'data:b' }]])).claro).toBe('data:b');
    expect(logoCompleta('Araras', new Map([['araras-academy', { claro: 'data:b' }]])).generica).toBe(true);
  });
});
