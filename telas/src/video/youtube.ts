/**
 * O player do YouTube dentro do site. O YouTube nem sempre obedece ao segundo do link: com histórico de exibição, ele pode abrir o vídeo
 * onde a pessoa parou da outra vez. No endereço sem cookies ele não sabe quem está vendo, e o segundo pedido vale.
 */
export const DO_PLAYER = 'https://www.youtube-nocookie.com';

export interface VideoDoYoutube {
  id: string;
  segundo: number;
}

const DO_YOUTUBE = /^(?:(?:www|m)\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)$/;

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
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  return { id, segundo: segundos(searchParams.get('t') ?? searchParams.get('start') ?? /^#t=(\w+)$/.exec(hash)?.[1] ?? null) };
}

/** O endereço do player, já tocando no segundo pedido. `origem` é o site: o player só conversa com ele. */
export function enderecoDoPlayer({ id, segundo }: VideoDoYoutube, origem: string, lingua: string): string {
  const pedido = new URLSearchParams({ start: String(segundo), autoplay: '1', playsinline: '1', rel: '0', hl: lingua, enablejsapi: '1', origin: origem });
  return `${DO_PLAYER}/embed/${id}?${pedido}`;
}

/** O que o player conta de si: se está tocando e em que segundo. */
export function lerRecado(recado: unknown): { tocando: boolean | null; segundo: number | null } {
  let info: { playerState?: unknown; currentTime?: unknown } | null | undefined;
  try {
    info = (JSON.parse(String(recado)) as { info?: typeof info } | null)?.info;
  } catch {
    // não é um recado do player
  }
  return { tocando: typeof info?.playerState === 'number' ? info.playerState === 1 : null, segundo: typeof info?.currentTime === 'number' ? info.currentTime : null };
}

/** O player pode começar uns 2 segundos antes do pedido (no quadro inteiro mais perto). Mais longe que isto, ele abriu no lugar errado. */
const FOLGA = 5;

/**
 * Confere onde o player começou e, se não foi no segundo pedido, leva até lá. Uma vez só: dali em diante o vídeo é da pessoa.
 * Devolve a função que para de ouvir.
 */
export function conferirOComeco(quadro: HTMLIFrameElement, pedido: number): () => void {
  let chamada: number | undefined;
  let tocando = false;
  let segundo: number | null = null;
  const dizer = (recado: object) => quadro.contentWindow?.postMessage(JSON.stringify({ ...recado, id: 1, channel: 'widget' }), DO_PLAYER);
  const parar = () => {
    window.clearInterval(chamada);
    window.removeEventListener('message', ouvir);
    quadro.removeEventListener('load', chamar);
  };
  const ouvir = (e: MessageEvent) => {
    if (e.origin !== DO_PLAYER || e.source !== quadro.contentWindow) return;
    window.clearInterval(chamada);
    const novo = lerRecado(e.data);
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
