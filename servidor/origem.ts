import { ROTAS_DO_COLETOR } from '../shared/partidas';
import { ROTAS_DOS_STATS } from '../shared/stats';

/** O que o script do Google e o coletor das partidas mandam: não vem de navegador e tem a própria assinatura. */
const ASSINADAS: ReadonlySet<string> = new Set(['/api/envio', '/api/envio/conferir', '/api/envio/agenda', ...Object.values(ROTAS_DO_COLETOR), ...Object.values(ROTAS_DOS_STATS)]);

/**
 * Contra pedido forjado por outro site (CSRF): toda ação tem que dizer que saiu daqui. O navegador preenche o "Origin"
 * sozinho e uma página não consegue mentir nele.
 */
export function veioDoSite(pedido: Request, url: URL): boolean {
  if (pedido.method === 'GET' || pedido.method === 'HEAD') return true;
  if (ASSINADAS.has(url.pathname)) return !pedido.headers.has('Cookie');
  const deOnde = pedido.headers.get('Sec-Fetch-Site');
  return pedido.headers.get('Origin') === url.origin && (deOnde === null || deOnde === 'same-origin');
}

/** A rede de um endereço IPv6 (os 64 primeiros bits). */
export function redeIpv6(ip: string): string {
  const mapeado = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapeado) return mapeado[1]!;
  const [antes = '', depois] = ip.toLowerCase().split('::');
  const cabeca = antes ? antes.split(':') : [];
  const cauda = depois ? depois.split(':') : [];
  const meio = depois === undefined ? [] : Array<string>(Math.max(0, 8 - cabeca.length - cauda.length)).fill('0');
  return [...cabeca, ...meio, ...cauda].slice(0, 4).map((g) => parseInt(g || '0', 16).toString(16)).join(':');
}
