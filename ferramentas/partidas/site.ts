/** A conversa com o site: três pedidos, assinados com a chave que o administrador gera na tela. */
import { gzipSync } from 'node:zlib';
import type { RespostaDeErro } from '../../shared/contrato.ts';
import { type EnvioDasLogos, type EnvioDasPartidas, type EstadoParaOColetor, type FalhaDoColetor, type RespostaDoEnvioDasPartidas, ROTAS_DO_COLETOR } from '../../shared/partidas.ts';
import { assinar } from '../assinar.ts';

/** O site não quis, ou não respondeu. */
export class SiteRecusou extends Error {
  readonly codigo: string;

  constructor(codigo: string, mensagem: string) {
    super(mensagem);
    this.codigo = codigo;
  }
}

export interface Site {
  estado: () => Promise<EstadoParaOColetor>;
  gravar: (envio: EnvioDasPartidas) => Promise<RespostaDoEnvioDasPartidas>;
  logos: (envio: EnvioDasLogos) => Promise<void>;
  falha: (codigo: FalhaDoColetor, http: number | null) => Promise<void>;
}

const TENTATIVAS = 3;

export function abrirSite(endereco: string, chave: string, { buscar = fetch, esperar = (ms: number) => new Promise((pronto) => setTimeout(pronto, ms)), agora = () => Date.now() } = {}): Site {
  async function mandar<T>(caminho: string, corpo: Uint8Array): Promise<T> {
    for (let vez = 1; ; vez++) {
      let resposta: Response | null = null;
      try {
        // assinado de novo a cada vez: o site não aceita o mesmo número duas vezes
        const cabecalhos = assinar(chave, caminho, corpo, { hora: agora() });
        resposta = await buscar(endereco + caminho, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(60_000), headers: cabecalhos, body: corpo as BodyInit });
        if (resposta.ok) return (await resposta.json()) as T;
      } catch {
        // sem rede, ou cortado no meio: vale tentar de novo
      }
      const status = resposta?.status ?? null;
      if (status !== null && status < 500) {
        const { erro = 'desconhecido' } = ((await resposta!.json().catch(() => ({}))) ?? {}) as Partial<RespostaDeErro>;
        throw new SiteRecusou(erro, `o site recusou (${status} ${/^[a-z_]{1,40}$/.test(erro) ? erro : 'desconhecido'})`);
      }
      if (vez >= TENTATIVAS) throw new SiteRecusou('sem_site', `o site não respondeu direito depois de ${vez} tentativas (${status ?? 'sem resposta'})`);
      await esperar(1000 * 2 ** vez);
    }
  }
  const json = (x: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(x));
  return {
    estado: () => mandar(ROTAS_DO_COLETOR.estado, json({})),
    gravar: (envio) => mandar(ROTAS_DO_COLETOR.gravar, new Uint8Array(gzipSync(JSON.stringify(envio)))),
    logos: async (envio) => void (await mandar(ROTAS_DO_COLETOR.logos, new Uint8Array(gzipSync(JSON.stringify(envio))))),
    falha: async (codigo, http) => void (await mandar(ROTAS_DO_COLETOR.falha, json({ codigo, http }))),
  };
}
