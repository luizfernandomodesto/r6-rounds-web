/**
 * O mesmo servidor, com o que só existe nos testes: andar com o relógio, olhar o banco por dentro e fazer o cofre demorar.
 * Este arquivo nunca entra no que é publicado (o wrangler monta a partir de servidor/index.ts).
 */
import type { Ambiente } from '../servidor/ambiente';
import { Banco as BancoDeVerdade } from '../servidor/banco';
import { Cofre as CofreDeVerdade } from '../servidor/cofre';
import servidor from '../servidor/index';

/**
 * Na Cloudflare o cofre roda em outro lugar e o banco atende outros pedidos enquanto espera. Aqui os dois dividem o mesmo
 * processador, e um pedido acabaria sempre antes do outro: a pausa devolve o atropelo que existe de verdade.
 */
export class Cofre extends CofreDeVerdade {
  // @ts-expect-error: de verdade a conta é direta; para quem chama por fora as duas são uma promessa
  override async moer(...pedido: Parameters<CofreDeVerdade['moer']>): Promise<Uint8Array> {
    const demora = Number((this.env as Ambiente & { DEMORA_DO_COFRE?: string }).DEMORA_DO_COFRE ?? 0);
    if (demora) await scheduler.wait(demora);
    return super.moer(...pedido);
  }
}

export class Banco extends BancoDeVerdade {
  override agora(): number {
    return Date.now() + Number(this.lerAjuste('teste_relogio') ?? 0);
  }
  async testar(pedido: { andar?: number; sql?: string; valores?: (string | number | null)[]; faxina?: boolean }): Promise<unknown> {
    if (pedido.andar) this.gravarAjuste('teste_relogio', String(this.agora() - Date.now() + pedido.andar));
    if (pedido.faxina) await this.alarm();
    return pedido.sql ? this.todos(pedido.sql, ...(pedido.valores ?? [])) : this.agora();
  }
}

export default {
  async fetch(pedido: Request, env: Ambiente): Promise<Response> {
    if (new URL(pedido.url).pathname === '/__teste') {
      const banco = env.BANCO.getByName('site') as unknown as { testar(p: unknown): Promise<unknown> };
      return Response.json(await banco.testar(await pedido.json()));
    }
    return servidor.fetch(pedido, env);
  },
};
