import { describe, expect, it } from 'vitest';
import { enderecoNoSegundo, videoDoYoutube } from './youtube';

const ID = 'inventado01';

describe('o vídeo no segundo do link', () => {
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
      expect([link, enderecoNoSegundo(link)]).toEqual([link, null]);
  });

  it('abre já tocando no segundo pedido, e o começo do vídeo também é um pedido', () => {
    expect(enderecoNoSegundo(`https://www.youtube.com/watch?v=${ID}&t=6220s`)).toBe(`https://www.youtube.com/embed/${ID}?start=6220&autoplay=1`);
    for (const comeco of ['', '&t=0', '&t=0s']) expect(enderecoNoSegundo(`https://www.youtube.com/watch?v=${ID}${comeco}`)).toBe(`https://www.youtube.com/embed/${ID}?start=1&autoplay=1`);
  });
});
