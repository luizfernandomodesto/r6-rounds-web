/**
 * Os vídeos do YouTube no segundo certo. A página de um vídeo no YouTube nem sempre obedece ao segundo do link: ela pode abrir onde a pessoa
 * parou da outra vez. Por isso o vídeo abre numa guia do próprio site, com o player do YouTube na tela toda: ali o site pede o segundo e
 * confere onde ele começou. (O player como guia inteira, sem uma página em volta, o YouTube recusa: erro 152.)
 */
import { CAMINHOS } from '../nucleo/destinos';

/** O player com a conta do YouTube da pessoa e, se ele recusar o vídeo, o sem cookies, que não sabe quem está vendo. */
export const DO_PLAYER = ['https://www.youtube.com', 'https://www.youtube-nocookie.com'] as const;
export type CasaDoPlayer = (typeof DO_PLAYER)[number];

export interface VideoDoYoutube {
  id: string;
  segundo: number;
}

const DO_YOUTUBE = /^(?:(?:www|m)\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)$/;
const ID = /^[\w-]{11}$/;

/** "6220", "6220s" e "1h43m40s". */
function segundos(texto: string | null): number {
  const partes = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(texto ?? '');
  const [h, m, s] = [1, 2, 3].map((i) => Number(partes?.[i] ?? 0));
  return h! * 3600 + m! * 60 + s!;
}

/** O vídeo e o segundo de um link do YouTube. null = outro site, ou uma página do YouTube que não é um vídeo. */
export function videoDoYoutube(link: string): VideoDoYoutube | null {
  if (!URL.canParse(link)) return null;
  const { hostname, pathname, searchParams, hash } = new URL(link);
  if (!DO_YOUTUBE.test(hostname)) return null;
  const doCaminho = (hostname === 'youtu.be' ? /^\/([^/]+)/ : /^\/(?:live|shorts|embed)\/([^/]+)/).exec(pathname)?.[1];
  const id = doCaminho ?? (pathname === '/watch' ? searchParams.get('v') : null);
  if (!id || !ID.test(id)) return null;
  return { id, segundo: segundos(searchParams.get('t') ?? searchParams.get('start') ?? /^#t=(\w+)$/.exec(hash)?.[1] ?? null) };
}

/** A guia do site que toca o vídeo de um link do YouTube. null = o link não é um vídeo do YouTube. */
export function paginaDoVideo(link: string, titulo: string): string | null {
  const video = videoDoYoutube(link);
  return video && `${CAMINHOS.video}?${new URLSearchParams({ v: video.id, t: String(video.segundo), ...(titulo && { n: titulo }) })}`;
}

/** O que o endereço dessa guia pede. */
export function videoDaPagina(busca: string): (VideoDoYoutube & { titulo: string }) | null {
  const pedido = new URLSearchParams(busca);
  const id = pedido.get('v') ?? '';
  return ID.test(id) ? { id, segundo: segundos(pedido.get('t')), titulo: pedido.get('n') ?? '' } : null;
}

/** O endereço do player, já tocando no segundo pedido. `origem` é o site: o player só conversa com ele. */
export function enderecoDoPlayer({ id, segundo }: VideoDoYoutube, casa: CasaDoPlayer, origem: string, lingua: string): string {
  // o segundo 0 o player não conta como pedido, e abriria onde a pessoa parou
  const pedido = new URLSearchParams({ start: String(Math.max(1, segundo)), autoplay: '1', playsinline: '1', rel: '0', hl: lingua, enablejsapi: '1', origin: origem });
  return `${casa}/embed/${id}?${pedido}`;
}

/** O que o player conta de si: se está tocando, em que segundo, e se ele se recusou a tocar o vídeo. */
export function lerRecado(recado: unknown): { tocando: boolean | null; segundo: number | null; recusou: boolean } {
  let lido = null as { event?: unknown; info?: { playerState?: unknown; currentTime?: unknown } | null } | null;
  try {
    lido = JSON.parse(String(recado)) as NonNullable<typeof lido>;
  } catch {
    // não é um recado do player
  }
  const { playerState, currentTime } = lido?.info ?? {};
  return { tocando: typeof playerState === 'number' ? playerState === 1 : null, segundo: typeof currentTime === 'number' ? currentTime : null, recusou: lido?.event === 'onError' };
}

/** O player pode começar uns 2 segundos antes do pedido (no quadro inteiro mais perto). Mais longe que isto, ele abriu no lugar errado. */
const FOLGA = 5;

/**
 * Confere onde o player começou e, se não foi no segundo pedido, leva até lá. Uma vez só: dali em diante o vídeo é da pessoa.
 * `aoRecusar`: o player disse que não toca este vídeo. Devolve a função que para de ouvir.
 */
export function conferirOComeco(quadro: HTMLIFrameElement, casa: CasaDoPlayer, pedido: number, aoRecusar: () => void): () => void {
  let chamada: number | undefined;
  let tocando = false;
  let segundo: number | null = null;
  const dizer = (recado: object) => quadro.contentWindow?.postMessage(JSON.stringify({ ...recado, id: 1, channel: 'widget' }), casa);
  const parar = () => {
    window.clearInterval(chamada);
    window.removeEventListener('message', ouvir);
    quadro.removeEventListener('load', chamar);
  };
  const ouvir = (e: MessageEvent) => {
    if (e.origin !== casa || e.source !== quadro.contentWindow) return;
    window.clearInterval(chamada);
    const novo = lerRecado(e.data);
    if (novo.recusou) {
      parar();
      aoRecusar();
      return;
    }
    tocando = novo.tocando ?? tocando;
    segundo = novo.segundo ?? segundo;
    if (!tocando || segundo === null) return;
    if (Math.abs(segundo - pedido) > FOLGA) dizer({ event: 'command', func: 'seekTo', args: [pedido, true] });
    parar();
  };
  // ele só fala depois de chamado, e pode ainda não estar ouvindo quando a página dele acaba de abrir
  const chamar = () => {
    window.clearInterval(chamada);
    chamada = window.setInterval(() => dizer({ event: 'listening' }), 250);
  };
  window.addEventListener('message', ouvir);
  quadro.addEventListener('load', chamar);
  return parar;
}
