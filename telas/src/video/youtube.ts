/**
 * O YouTube nem sempre obedece ao segundo do link: a página de um vídeo pode abrir onde a pessoa parou da outra vez. O player dele em guia
 * própria obedece, também com a conta aberta.
 */

const DO_YOUTUBE = /^(?:(?:www|m)\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)$/;

/** "6220", "6220s" e "1h43m40s". */
function segundos(texto: string | null): number {
  const partes = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(texto ?? '');
  const [h, m, s] = [1, 2, 3].map((i) => Number(partes?.[i] ?? 0));
  return h! * 3600 + m! * 60 + s!;
}

/** O vídeo e o segundo de um link do YouTube. null = outro site, ou uma página do YouTube que não é um vídeo. */
export function videoDoYoutube(link: string): { id: string; segundo: number } | null {
  if (!URL.canParse(link)) return null;
  const { hostname, pathname, searchParams, hash } = new URL(link);
  if (!DO_YOUTUBE.test(hostname)) return null;
  const doCaminho = (hostname === 'youtu.be' ? /^\/([^/]+)/ : /^\/(?:live|shorts|embed)\/([^/]+)/).exec(pathname)?.[1];
  const id = doCaminho ?? (pathname === '/watch' ? searchParams.get('v') : null);
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  return { id, segundo: segundos(searchParams.get('t') ?? searchParams.get('start') ?? /^#t=(\w+)$/.exec(hash)?.[1] ?? null) };
}

/** O endereço que abre o vídeo no segundo do link, já tocando. O segundo 0 ele não conta como pedido, e abriria onde a pessoa parou. */
export function enderecoNoSegundo(link: string): string | null {
  const video = videoDoYoutube(link);
  return video && `https://www.youtube.com/embed/${video.id}?start=${Math.max(1, video.segundo)}&autoplay=1`;
}
