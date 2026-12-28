import { describe, expect, it } from 'vitest';
import { DO_PLAYER, enderecoDoPlayer, lerRecado, paginaDoVideo, videoDaPagina, videoDoYoutube } from './youtube';

const ID = 'inventado01';

describe('o player do YouTube', () => {
  it('acha o vídeo e o segundo em todo tipo de link', () => {
    for (const [link, segundo] of [
      [`https://www.youtube.com/watch?v=${ID}&t=6220s`, 6220],
      [`https://www.youtube.com/watch?v=${ID}&t=6220`, 6220],
      [`https://www.youtube.com/watch?t=6220s&v=${ID}`, 6220],
      [`https://www.youtube.com/watch?v=${ID}&t=1h43m40s`, 6220],
      [`https://www.youtube.com/watch?v=${ID}&t=2m`, 120],
      [`https://www.youtube.com/watch?v=${ID}#t=90s`, 90],
      [`https://www.youtube.com/live/${ID}?si=a-B_c&t=7399`, 7399],
      [`https://youtu.be/${ID}?t=15`, 15],
      [`https://m.youtube.com/watch?v=${ID}`, 0],
      [`https://youtube.com/shorts/${ID}`, 0],
      [`https://www.youtube.com/embed/${ID}?start=30`, 30],
      [`https://www.youtube.com/watch?v=${ID}&t=logo`, 0],
    ] as const)
      expect([link, videoDoYoutube(link)]).toEqual([link, { id: ID, segundo }]);
  });

  it('o que não é um vídeo do YouTube continua um link comum', () => {
    for (const link of [
      '',
      'Link',
      `https://video.exemplo/watch?v=${ID}`,
      `https://youtube.com.exemplo/watch?v=${ID}`,
      `https://exemplo-youtube.com/watch?v=${ID}`,
      'https://www.youtube.com/@fulano',
      'https://www.youtube.com/playlist?list=PLinventada',
      'https://www.youtube.com/watch?v=curto',
      `https://www.youtube.com/watch?v=${ID}/../x`,
    ])
      expect([link, videoDoYoutube(link)]).toEqual([link, null]);
  });

  it('a guia do vídeo recebe o que o link pediu', () => {
    const pagina = paginaDoVideo(`https://www.youtube.com/watch?v=${ID}&t=6220s`, 'Bank R7 vs Fulanos & Cia, 01/05/31')!;
    const { pathname, search } = new URL(pagina, 'https://site.exemplo');
    expect(pathname).toBe('/video');
    expect(videoDaPagina(search)).toEqual({ id: ID, segundo: 6220, titulo: 'Bank R7 vs Fulanos & Cia, 01/05/31' });
    expect(videoDaPagina(`?v=${ID}`)).toEqual({ id: ID, segundo: 0, titulo: '' });
    expect(paginaDoVideo('https://video.exemplo/1?t=5', 'Bank')).toBeNull();
    for (const errado of ['', '?v=', '?v=curto', `?v=${ID}/x`, `?v=../${ID}`, '?t=10']) expect([errado, videoDaPagina(errado)]).toEqual([errado, null]);
  });

  it('pede ao player o segundo certo, já tocando, e o começo do vídeo também é um pedido', () => {
    for (const casa of DO_PLAYER) {
      const url = new URL(enderecoDoPlayer({ id: ID, segundo: 6220 }, casa, 'https://site.exemplo', 'pt'));
      expect(url.origin + url.pathname).toBe(`${casa}/embed/${ID}`);
      expect(Object.fromEntries(url.searchParams)).toMatchObject({ start: '6220', autoplay: '1', enablejsapi: '1', origin: 'https://site.exemplo', hl: 'pt' });
      expect(new URL(enderecoDoPlayer({ id: ID, segundo: 0 }, casa, 'https://site.exemplo', 'en')).searchParams.get('start')).toBe('1');
    }
  });

  it('entende os recados do player, e o que não é recado não quebra nada', () => {
    const nada = { tocando: null, segundo: null, recusou: false };
    expect(lerRecado('{"event":"infoDelivery","info":{"playerState":1,"currentTime":6218.4}}')).toEqual({ tocando: true, segundo: 6218.4, recusou: false });
    expect(lerRecado('{"event":"infoDelivery","info":{"playerState":-1}}')).toEqual({ ...nada, tocando: false });
    expect(lerRecado('{"event":"onError","info":150}')).toEqual({ ...nada, recusou: true });
    for (const outro of ['', 'oi', 'null', '{}', '7', '{"event":"onReady","info":null}', undefined, { info: 1 }]) expect([outro, lerRecado(outro)]).toEqual([outro, nada]);
  });
});
