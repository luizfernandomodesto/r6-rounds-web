import type { Ambiente } from './ambiente';
import { veioDoSite } from './origem';
import { Recusa } from './pedido';

export { Arquivo } from './arquivo';
export { Banco } from './banco';
export { Cofre } from './cofre';

/**
 * A porta da frente. As telas são arquivos parados e nem passam por aqui; só chega o que começa com "/api/". Ela confere
 * se o pedido saiu do próprio site e entrega ao banco, que tem as regras.
 */
export default {
  async fetch(pedido: Request, env: Ambiente): Promise<Response> {
    const url = new URL(pedido.url);
    if (!url.pathname.startsWith('/api/')) return new Recusa('nao_existe').resposta();
    if (pedido.method === 'OPTIONS') return new Recusa('metodo').resposta(); // nenhum outro site conversa com este
    if (!veioDoSite(pedido, url)) return new Recusa('origem').resposta();
    try {
      return await env.BANCO.getByName('site').fetch(pedido);
    } catch (erro) {
      console.error('o banco não respondeu', erro instanceof Error ? erro.message : 'desconhecido');
      return new Recusa('interno').resposta();
    }
  },
} satisfies ExportedHandler<Ambiente>;
