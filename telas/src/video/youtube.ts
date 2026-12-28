/**
 * Os vídeos do YouTube no segundo certo. O vídeo abre na página do YouTube, em outra guia, e o endereço nunca é o texto da planilha: o site
 * lê dali o vídeo e o segundo (`videoDoYoutube`) e escreve o link de novo, sempre da mesma forma (`linkDoYoutube`). Assim não vai junto o que
 * vem ao copiar um link ("si=", "feature=", a lista), nem "t=0", que para o YouTube não é pedido: ele abriria onde a pessoa parou da outra vez.
 */
import { CAMINHOS } from '../nucleo/destinos';

export interface VideoDoYoutube {
  id: string;
  /** Inteiro, de 0 em diante. */
  segundo: number;
}

const DO_YOUTUBE = /^(?:(?:www|m)\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)$/;
const ID = /^[\w-]{11}$/;
/** No lugar do vídeo, o endereço do player aceita uma lista ("videoseries") e a live de um canal ("live_stream"): têm 11 letras e não são vídeos. */
const NAO_E_VIDEO = ['videoseries', 'live_stream'];
/** Os nomes do segundo num link do YouTube: "t" na página do vídeo, "start" no player e "time_continue" nos links antigos. */
const DO_SEGUNDO = ['t', 'start', 'time_continue'];
/**
 * Cada pedido de segundo que o texto do link traz, inclusive os escritos de um jeito que o site não lê: "t%3D100" (o "=" em código),
 * "&#38;t=100", " t=100".
 */
const PEDIDO_DE_SEGUNDO = new RegExp(`(?:^|[^a-z0-9_])(?:${DO_SEGUNDO.join('|')})\\s*(?:=|%3d)`, 'gi');

/**
 * "6220", "6220s", "2m" e "1h43m40s". null = não dá para ler com certeza: "1:30", "90.5", nada escrito, ou "1h30", que tanto pode ser
 * 1h30min quanto 1h e 30 s.
 */
function segundoDoTexto(texto: string): number | null {
  const partes = /^()()(\d+)$/.exec(texto) ?? /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i.exec(texto);
  if (!partes || texto === '') return null;
  const [h, m, s] = [1, 2, 3].map((i) => Number(partes[i] || 0));
  const total = h! * 3600 + m! * 60 + s!;
  return Number.isSafeInteger(total) ? total : null;
}

/** O que o endereço traz com um destes nomes. Link copiado de uma página pode trazer "&amp;t=" no lugar de "&t=": é o mesmo pedido. */
const valores = (pedido: URLSearchParams, nomes: readonly string[]): string[] =>
  [...pedido].filter(([nome]) => nomes.includes(nome.toLowerCase().replace(/^(?:amp;)+/, ''))).map(([, valor]) => valor.trim());

/** O texto sem os códigos do endereço ("%3D" é "=", "+" é espaço). */
function semCodigos(texto: string): string {
  const comEspacos = texto.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(comEspacos);
  } catch {
    return comEspacos;
  }
}

/**
 * O vídeo e o segundo de um link do YouTube, em qualquer das formas dele: "watch?v=", "/live/", "/shorts/", "/embed/" e "youtu.be/", com o
 * segundo em "t", em "start" ou depois do "#". Link sem segundo pede o começo (0).
 * null = não é um vídeo do YouTube, ou o site não sabe ler o link por inteiro: segundo com texto estranho ou escrito onde o site não lê, dois
 * segundos ou dois vídeos diferentes no mesmo link. Aí o link fica como está: o site nunca troca o segundo por um palpite.
 */
export function videoDoYoutube(link: string): VideoDoYoutube | null {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  const { protocol, hostname, pathname, search, searchParams, hash } = url;
  if (!/^https?:$/.test(protocol) || !DO_YOUTUBE.test(hostname)) return null;
  const doCaminho = (hostname === 'youtu.be' ? /^\/([^/]+)/ : /^\/(?:live|shorts|embed)\/([^/]+)/).exec(pathname)?.[1];
  // um vídeo no caminho e outro em "v" são dois vídeos
  const emV = valores(searchParams, ['v']);
  const ids = new Set(doCaminho ? [doCaminho, ...emV] : /^\/watch\/?$/.test(pathname) ? emV : []);
  const [id] = ids;
  if (ids.size !== 1 || !id || !ID.test(id) || NAO_E_VIDEO.includes(id)) return null;
  const lidos = [searchParams, new URLSearchParams(hash.slice(1))].flatMap((onde) => valores(onde, DO_SEGUNDO));
  // o link traz um pedido de segundo que o site não leu: ele não some calado, nem vira o começo do vídeo
  if ((semCodigos(search + hash).match(PEDIDO_DE_SEGUNDO) ?? []).length > lidos.length) return null;
  const pedidos = new Set(lidos.map(segundoDoTexto));
  const [segundo = 0] = pedidos;
  return pedidos.size > 1 || segundo === null ? null : { id, segundo };
}

/**
 * O link do vídeo na página do YouTube: é o único jeito de escrever um, e só ele vai para a tela. O segundo é inteiro e no mínimo 1: "t=0"
 * o YouTube não conta como pedido, e abriria onde a pessoa parou.
 */
export const linkDoYoutube = ({ id, segundo }: VideoDoYoutube): string => `https://www.youtube.com/watch?v=${id}&t=${Math.max(1, Math.floor(segundo))}s`;

/**
 * Para onde vai o endereço de quando o vídeo tocava dentro do site, "/video?v=<id>&t=<segundo>" (o segundo antes ou depois do "#"): uma guia
 * ou um favorito daquele tempo abre o mesmo segundo no YouTube. Sem um vídeo que dê para ler, abre o começo do site.
 */
export function destinoDoVideoAntigo({ search, hash }: Pick<Location, 'search' | 'hash'>): string {
  // o endereço antigo tem a forma do link do YouTube: o vídeo em "v" e o segundo em "t". O "n" era o nome da guia, um texto qualquer: fica de fora
  const [antes, depois] = [search, hash.slice(1)].map((pedido) => {
    const semNome = new URLSearchParams(pedido);
    semNome.delete('n');
    return semNome.toString();
  });
  const video = videoDoYoutube(`https://www.youtube.com/watch?${antes}#${depois}`);
  return video ? linkDoYoutube(video) : CAMINHOS.inicio;
}
