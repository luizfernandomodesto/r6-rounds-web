import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LinkDoVideo } from './LinkDoVideo';
import { destinoDoVideoAntigo, linkDoYoutube, videoDoYoutube } from './youtube';

const ID = 'inventado01';

/** Cada forma de escrever um link do YouTube numa planilha, e o segundo que ela pede. */
const FORMAS: readonly (readonly [link: string, segundo: number])[] = [
  [`https://www.youtube.com/watch?v=${ID}&t=6220s`, 6220],
  [`https://www.youtube.com/watch?v=${ID}&t=6220`, 6220],
  [`https://www.youtube.com/watch?t=6220s&v=${ID}`, 6220],
  [`https://www.youtube.com/watch?v=${ID}&t=1h43m40s`, 6220],
  [`https://www.youtube.com/watch?v=${ID}&t=1h2m3s`, 3723],
  [`https://www.youtube.com/watch?v=${ID}&t=1H2M3S`, 3723],
  [`https://www.youtube.com/watch?v=${ID}&t=2m`, 120],
  [`https://www.youtube.com/watch?v=${ID}&t=1h`, 3600],
  [`https://www.youtube.com/watch?v=${ID}&t=1h5s`, 3605],
  [`https://www.youtube.com/watch?v=${ID}&t=90m`, 5400],
  [`https://www.youtube.com/watch?v=${ID}&t=0`, 0],
  [`https://www.youtube.com/watch?v=${ID}&t=0s`, 0],
  [`https://www.youtube.com/watch?v=${ID}&t=007`, 7],
  [`https://www.youtube.com/watch?v=${ID}`, 0],
  [`https://www.youtube.com/watch/?v=${ID}&t=45`, 45],
  [`https://www.youtube.com/watch?v=${ID}#t=90s`, 90],
  [`https://www.youtube.com/watch?v=${ID}#t=1m30s`, 90],
  [`https://www.youtube.com/watch?v=${ID}&t=90s#t=90`, 90],
  [`https://www.youtube.com/watch?v=${ID}&start=30`, 30],
  [`https://www.youtube.com/watch?v=${ID}&time_continue=30`, 30],
  [`https://www.youtube.com/watch?app=desktop&feature=youtu.be&si=a-B_c&v=${ID}&list=PLinventada&index=3&pp=x&t=77s`, 77],
  [`https://www.youtube.com/watch?v=${ID}&amp;t=6220s`, 6220],
  [`https://www.youtube.com/watch?v=${ID}&t=6220s%20`, 6220],
  [`https://www.youtube.com/live/${ID}?si=a-B_c&t=7408`, 7408],
  [`https://www.youtube.com/live/${ID}?t=7408s&si=a-B_c`, 7408],
  [`https://www.youtube.com/live/${ID}`, 0],
  [`https://youtube.com/live/${ID}?feature=share&t=12`, 12],
  [`https://youtu.be/${ID}?t=9`, 9],
  [`https://youtu.be/${ID}?si=a-B_c&t=9s`, 9],
  [`https://youtu.be/${ID}`, 0],
  [`https://m.youtube.com/watch?v=${ID}&t=33s`, 33],
  [`https://m.youtube.com/watch?v=${ID}`, 0],
  [`https://youtube.com/shorts/${ID}`, 0],
  [`https://www.youtube.com/embed/${ID}?start=9`, 9],
  [`https://www.youtube-nocookie.com/embed/${ID}?start=9&autoplay=1`, 9],
  [`http://www.youtube.com/watch?v=${ID}&t=5`, 5],
  [`HTTPS://WWW.YOUTUBE.COM/watch?v=${ID}&t=5`, 5],
  [`  https://www.youtube.com/watch?v=${ID}&t=6220s  `, 6220],
  [`\thttps://youtu.be/${ID}?t=9\n`, 9],
  [`https://www.youtube.com/watch?V=${ID}&T=77`, 77],
  [`https://www.youtube.com/watch?v=${ID}&START=30`, 30],
  [`https://www.youtube.com/watch?v=${ID}&%74=45`, 45],
  [`https://www.youtube.com/watch?v=${ID}&t=45&t=45s`, 45],
  [`https://www.youtube.com/watch?v=${ID}&t=60&start=1m#t=60s`, 60],
  [`https://www.youtube.com/live/${ID}/?t=5`, 5],
  [`https://youtu.be/${ID}/?t=5`, 5],
  [`https://www.youtube.com/live/${ID}?v=${ID}&t=5`, 5],
  // nomes parecidos com os do segundo, que não são pedido de segundo
  [`https://www.youtube.com/watch?v=${ID}&list=RDinventada&start_radio=1`, 0],
  [`https://www.youtube.com/watch?v=${ID}&autostart=1&playlist=PLt&context=x&at=7`, 0],
  [`https://www.youtube.com/watch?v=${ID}&t=9007199254740991`, Number.MAX_SAFE_INTEGER],
];

/** Links do YouTube com o vídeo certo e o segundo escrito de um jeito que o site não sabe ler com certeza. */
const SEGUNDO_ESTRANHO = [
  `https://www.youtube.com/watch?v=${ID}&t=logo`,
  `https://www.youtube.com/watch?v=${ID}&t=`,
  `https://www.youtube.com/watch?v=${ID}&t=1:30`,
  `https://www.youtube.com/watch?v=${ID}&t=1:02:03`,
  `https://www.youtube.com/watch?v=${ID}&t=90.5`,
  `https://www.youtube.com/watch?v=${ID}&t=-5`,
  `https://www.youtube.com/watch?v=${ID}&t=1h30`,
  `https://www.youtube.com/watch?v=${ID}&t=1m30`,
  `https://www.youtube.com/watch?v=${ID}&t=30s1m`,
  `https://www.youtube.com/watch?v=${ID}&t=12min`,
  `https://www.youtube.com/watch?v=${ID}&t=6220s.`,
  `https://www.youtube.com/watch?v=${ID}&t=6220s,`,
  `https://www.youtube.com/watch?v=${ID}&t=1e3`,
  `https://www.youtube.com/watch?v=${ID}&t=0x10`,
  `https://www.youtube.com/watch?v=${ID}&t=99999999999999999999`,
  `https://www.youtube.com/watch?v=${ID}&t=١٢٣`,
  `https://www.youtube.com/watch?v=${ID}&t=6 220`,
  `https://www.youtube.com/watch?v=${ID}&t=100&t=200`,
  `https://www.youtube.com/watch?v=${ID}&t=100&start=200`,
  `https://www.youtube.com/watch?v=${ID}&t=100#t=200`,
  `https://www.youtube.com/watch?v=${ID}&t=100&amp;t=200`,
  `https://www.youtube.com/watch?v=${ID}&t=100&t=`,
  `https://www.youtube.com/watch?v=${ID}#t=logo`,
  `https://www.youtube.com/live/${ID}?t=1:30`,
  `https://youtu.be/${ID}?t=1:30`,
  `https://www.youtube.com/embed/${ID}?start=logo`,
  `https://www.youtube.com/watch?v=${ID}&t=9007199254740992`,
  `https://www.youtube.com/watch?v=${ID}&t=2501999792983609h`,
  `https://www.youtube.com/watch?v=${ID}&t`,
  `https://www.youtube.com/watch?v=${ID}#t`,
  // o pedido de segundo escrito onde o site não lê: não some calado, nem vira o começo do vídeo
  `https://www.youtube.com/watch?v=${ID}&t%3D100`,
  `https://www.youtube.com/watch?v=${ID}&t%253D100`,
  `https://www.youtube.com/watch?v=${ID}&start%3D100`,
  `https://www.youtube.com/live/${ID}?si=a-B_c%26t%3D100`,
  `https://youtu.be/${ID}?si=a-B_c%26t%3D100`,
  `https://www.youtube.com/watch?v=${ID}&#38;t=100`,
  `https://www.youtube.com/watch?v=${ID}&#x26;t=100`,
  `https://www.youtube.com/watch?v=${ID}&%20t=100`,
  `https://www.youtube.com/watch?v=${ID}&+t=100`,
  `https://www.youtube.com/watch?v=${ID}&t%20=100`,
  `https://www.youtube.com/watch?v=${ID}&t+=100`,
  `https://www.youtube.com/watch?v=${ID}#x?t=100`,
  `https://www.youtube.com/watch?v=${ID}&x=%E0%A4%A&t%3D100`,
  // um lido e outro não: são dois pedidos
  `https://www.youtube.com/watch?v=${ID}&t=100&t%3D200`,
  `https://www.youtube.com/watch?v=${ID}&t=100&%20t=200`,
  `https://www.youtube.com/watch?v=${ID}&t=100#x?t=200`,
];

const NAO_E_VIDEO = [
  '',
  'Link',
  `www.youtube.com/watch?v=${ID}&t=5`,
  `https://video.exemplo/watch?v=${ID}`,
  `https://youtube.com.exemplo/watch?v=${ID}`,
  `https://exemplo-youtube.com/watch?v=${ID}`,
  `https://music.youtube.com/watch?v=${ID}`,
  `ftp://www.youtube.com/watch?v=${ID}`,
  'https://www.youtube.com/@fulano',
  'https://www.youtube.com/playlist?list=PLinventada',
  'https://www.youtube.com/watch?t=100',
  'https://www.youtube.com/watch?v=curto',
  `https://www.youtube.com/watch?v=${ID}x`,
  `https://www.youtube.com/watch?v=${ID}/../x`,
  `https://www.youtube.com/watch?v=${ID}&v=inventado02`,
  `https://www.youtube.com/live/${ID}x?t=5`,
  'https://youtu.be/',
  // no endereço do player, uma lista e a live de um canal ficam no lugar do vídeo, com 11 letras
  'https://www.youtube.com/embed/videoseries?list=PLinventada',
  'https://www.youtube.com/embed/live_stream?channel=UCinventado',
  'https://www.youtube.com/watch?v=videoseries',
  // um vídeo no caminho e outro em "v"
  `https://youtu.be/${ID}?v=inventado02&t=5`,
  `https://www.youtube.com/live/${ID}?v=inventado02&t=5`,
  `https://www.youtube.com/embed/${ID}?v=&start=5`,
  `https://www.youtube.com/watch?v=${ID}%26t%3D100`,
  `https://www.youtube.com/watch?v=${ID}?t=100`,
  `https://youtu.be/${ID}&t=100`,
  `https://www.youtube.com/watch/${ID}?t=100`,
  `https://www.youtube.com./watch?v=${ID}&t=100`,
  'https://www.youtube.com/watch?v=inventado0&t=5',
  'https://www.youtube.com/watch?v=inventado012&t=5',
];

/** Sempre os mesmos números "ao acaso": o teste não muda de uma rodada para a outra. */
function sorteio(semente: number) {
  let s = semente;
  return (ate: number) => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return Math.floor((s / 2147483648) * ate);
  };
}

describe('o link do vídeo no YouTube', () => {
  it('acha o vídeo e o segundo em toda forma de link, e escreve sempre o mesmo link', () => {
    for (const [link, segundo] of FORMAS) {
      expect([link, videoDoYoutube(link)]).toEqual([link, { id: ID, segundo }]);
      expect([link, linkDoYoutube(videoDoYoutube(link)!)]).toEqual([link, `https://www.youtube.com/watch?v=${ID}&t=${segundo || 1}s`]);
    }
  });

  it('a forma do link: a página do YouTube, o vídeo e o segundo, inteiro e nunca 0', () => {
    expect(linkDoYoutube({ id: ID, segundo: 6220 })).toBe('https://www.youtube.com/watch?v=inventado01&t=6220s');
    expect(linkDoYoutube({ id: 'a-b_c-d_e-f', segundo: 1 })).toBe('https://www.youtube.com/watch?v=a-b_c-d_e-f&t=1s');
    // "t=0" o YouTube não conta como pedido: abriria onde a pessoa parou
    expect(linkDoYoutube({ id: ID, segundo: 0 })).toBe('https://www.youtube.com/watch?v=inventado01&t=1s');
    expect(linkDoYoutube({ id: ID, segundo: 90.9 })).toBe('https://www.youtube.com/watch?v=inventado01&t=90s');
    expect(linkDoYoutube({ id: ID, segundo: 0.4 })).toBe('https://www.youtube.com/watch?v=inventado01&t=1s');
  });

  it('ida e volta: o link escrito, lido de novo, dá o mesmo vídeo no mesmo segundo', () => {
    const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const acaso = sorteio(20311);
    const segundos = [1, 2, 9, 10, 59, 60, 61, 3599, 3600, 3601, 6220, 43199, 86400, 359999, Number.MAX_SAFE_INTEGER];
    for (let i = 0; i < 3000; i++) {
      const id = Array.from({ length: 11 }, () => letras[acaso(letras.length)]).join('');
      const segundo = i < segundos.length ? segundos[i]! : 1 + acaso(i % 2 ? 600 : 50_000);
      const link = linkDoYoutube({ id, segundo });
      expect(link).toBe(`https://www.youtube.com/watch?v=${id}&t=${segundo}s`);
      expect([link, videoDoYoutube(link)]).toEqual([link, { id, segundo }]);
      // o link que o site escreveu, passando de novo pelo site, sai igual
      expect(linkDoYoutube(videoDoYoutube(link)!)).toBe(link);
    }
    // o começo do vídeo é o segundo 1
    expect(videoDoYoutube(linkDoYoutube({ id: ID, segundo: 0 }))).toEqual({ id: ID, segundo: 1 });
  });

  it('segundo que não dá para ler com certeza não vira outro número: o link fica como está', () => {
    for (const link of SEGUNDO_ESTRANHO) {
      expect([link, videoDoYoutube(link)]).toEqual([link, null]);
      expect(renderToStaticMarkup(createElement(LinkDoVideo, { url: link }))).toBe(renderToStaticMarkup(createElement('a', { href: link, target: '_blank', rel: 'noopener noreferrer' })));
    }
  });

  it('o que não é um vídeo do YouTube continua um link comum', () => {
    for (const link of NAO_E_VIDEO) expect([link, videoDoYoutube(link)]).toEqual([link, null]);
  });

  it('na tela: a página do YouTube em outra guia, sem nada do link da planilha além do vídeo e do segundo', () => {
    const naTela = (url: string, resto: object = {}) => renderToStaticMarkup(createElement(LinkDoVideo, { url, ...resto }, 'Watch'));
    expect(naTela(`https://www.youtube.com/live/${ID}?si=a-B_c&feature=share&t=7408`, { className: 'ver', 'aria-label': 'Bank' })).toBe(
      '<a class="ver" aria-label="Bank" href="https://www.youtube.com/watch?v=inventado01&amp;t=7408s" target="_blank" rel="noopener noreferrer">Watch</a>',
    );
    expect(naTela(`https://youtu.be/${ID}`)).toBe('<a href="https://www.youtube.com/watch?v=inventado01&amp;t=1s" target="_blank" rel="noopener noreferrer">Watch</a>');
    expect(naTela('https://video.exemplo/7?t=300')).toBe('<a href="https://video.exemplo/7?t=300" target="_blank" rel="noopener noreferrer">Watch</a>');
    // quem usa o link não muda para onde ele vai nem como abre
    expect(naTela(`https://youtu.be/${ID}?t=9`, { href: '/outra', target: '_self', rel: 'opener' })).toBe('<a href="https://www.youtube.com/watch?v=inventado01&amp;t=9s" target="_blank" rel="noopener noreferrer">Watch</a>');
  });

  it('nenhuma tela escreve por conta própria um link que abre em outra guia: só o LinkDoVideo e o PDF de um goal', () => {
    const telas = join(import.meta.dirname, '..');
    const comGuiaNova = readdirSync(telas, { withFileTypes: true, recursive: true })
      .filter((e) => e.isFile() && e.name.endsWith('.tsx') && /target=|youtube\.com|youtu\.be/.test(readFileSync(join(e.parentPath, e.name), 'utf8')))
      .map((e) => e.name);
    expect(comGuiaNova.sort()).toEqual(['Cartao.tsx', 'LinkDoVideo.tsx']);
    expect(readFileSync(join(telas, 'paginas', 'goals', 'Cartao.tsx'), 'utf8').match(/target=/g)).toHaveLength(1);
  });

  it('o endereço de quando o vídeo tocava dentro do site leva ao mesmo segundo no YouTube', () => {
    const destino = (endereco: string) => {
      const { search, hash } = new URL(endereco, 'https://site.exemplo');
      return destinoDoVideoAntigo({ search, hash });
    };
    for (const [endereco, segundo] of [
      [`/video?v=${ID}#t=6220&n=Bank+R7+vs+Fulanos+%26+Cia%2C+01%2F05%2F31`, 6220],
      [`/video?v=${ID}#n=Bank+R7&t=500&ok=1`, 500],
      [`/video?v=${ID}&t=6220&n=Bank+R7`, 6220],
      [`/video?v=${ID}#t=0`, 1],
      [`/video?v=${ID}`, 1],
      [`/video?v=${ID}&n=t%3D99`, 1],
      [`/video?v=${ID}#n=%26t%3D99+t%3D5&t=40`, 40],
      [`/video?n=Bank+%26+t%3D7&v=${ID}`, 1],
    ] as const)
      expect([endereco, destino(endereco)]).toEqual([endereco, `https://www.youtube.com/watch?v=${ID}&t=${segundo}s`]);
    // sem um vídeo que dê para ler, o começo do site
    for (const endereco of ['/video', '/video?v=', '/video?v=curto', `/video?v=${ID}/x`, `/video?v=../${ID}`, '/video?t=10', '/video#t=10', `/video?v=${ID}#t=logo`, `/video?v=${ID}&t=5#t=9`, `/video?v=${ID}&t%3D5`, `/video?v=${ID}#%20t=5`, `/video?v=https://exemplo.invalid/`])
      expect([endereco, destino(endereco)]).toEqual([endereco, '/']);
  });
});
