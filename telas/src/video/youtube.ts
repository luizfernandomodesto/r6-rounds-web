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

/**
 * A guia do site que toca o vídeo de um link do YouTube: o endereço e o nome dela. null = o link não é um vídeo do YouTube.
 * Cada vídeo tem a sua guia. O segundo vai depois do "#": assim outro round do mesmo vídeo não abre a guia de novo, e o player que já está
 * tocando só pula até lá, sem a espera do começo.
 */
export function paginaDoVideo(link: string, titulo: string): { endereco: string; guia: string } | null {
  const video = videoDoYoutube(link);
  const pedido = video && new URLSearchParams({ t: String(video.segundo), ...(titulo && { n: titulo }) });
  return video && { endereco: `${CAMINHOS.video}?v=${video.id}#${pedido}`, guia: `video-${video.id}` };
}

export type PedidoDeVideo = VideoDoYoutube & { titulo: string };

/** O que o endereço dessa guia pede. */
export function videoDaPagina({ search, hash }: Pick<Location, 'search' | 'hash'>): PedidoDeVideo | null {
  const pedido = new URLSearchParams(`${search}&${hash.slice(1)}`);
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

/** O player pode começar uns 2 segundos antes do pedido (no quadro inteiro mais perto). Mais longe que isto, ele está no lugar errado. */
const FOLGA = 5;
/** Quantas vezes o site insiste no segundo pedido, uma por segundo. */
const TENTATIVAS = 20;
/** Já no lugar certo, o site ainda olha por uns segundos (ms): um pulo deste tamanho (s) logo no começo é do YouTube, e não da pessoa. */
const VIGIA = 3000;
const PULO = 60;

/**
 * Leva o player ao segundo pedido e insiste até ele tocar ali. Chegou e ficou: dali em diante o vídeo é da pessoa, até o próximo pedido.
 * `aoRecusar`: o player disse que não toca este vídeo. `levar`: outro segundo do mesmo vídeo. `parar`: não ouve mais o player.
 */
export function conduzir(quadro: HTMLIFrameElement, casa: CasaDoPlayer, inicio: number, aoRecusar: () => void) {
  let chamada: number | undefined;
  let pedido = inicio;
  let chegou: number | null = null;
  let tentativas = 0;
  let ultima = -Infinity;
  let tocando = false;
  let segundo: number | null = null;
  const dizer = (recado: object) => quadro.contentWindow?.postMessage(JSON.stringify({ ...recado, id: 1, channel: 'widget' }), casa);
  const pular = () => {
    tentativas += 1;
    ultima = performance.now();
    dizer({ event: 'command', func: 'seekTo', args: [pedido, true] });
  };
  const ouvir = (e: MessageEvent) => {
    if (e.origin !== casa || e.source !== quadro.contentWindow) return;
    window.clearInterval(chamada);
    const agora = performance.now();
    if (chegou !== null && agora - chegou > VIGIA) return;
    const novo = lerRecado(e.data);
    if (novo.recusou) {
      parar();
      aoRecusar();
      return;
    }
    tocando = novo.tocando ?? tocando;
    segundo = novo.segundo ?? segundo;
    if (!tocando || segundo === null) return;
    const longe = Math.abs(segundo - pedido);
    if (longe <= FOLGA) chegou ??= agora;
    else if (longe > (chegou === null ? FOLGA : PULO) && tentativas < TENTATIVAS && agora - ultima >= 1000) pular();
  };
  // ele só fala depois de chamado, e pode ainda não estar ouvindo quando a página dele acaba de abrir
  const chamar = () => {
    window.clearInterval(chamada);
    chamada = window.setInterval(() => dizer({ event: 'listening' }), 250);
  };
  const parar = () => {
    window.clearInterval(chamada);
    window.removeEventListener('message', ouvir);
    quadro.removeEventListener('load', chamar);
  };
  const levar = (outro: number) => {
    pedido = outro;
    chegou = null;
    tentativas = 0;
    // o segundo onde ele estava não conta como chegada
    segundo = null;
    pular();
    dizer({ event: 'command', func: 'playVideo', args: [] });
  };
  window.addEventListener('message', ouvir);
  quadro.addEventListener('load', chamar);
  return { levar, parar };
}
