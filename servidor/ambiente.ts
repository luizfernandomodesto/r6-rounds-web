import type { Arquivo } from './arquivo';
import type { Banco } from './banco';
import type { Cofre } from './cofre';

export interface Ambiente {
  BANCO: DurableObjectNamespace<Banco>;
  COFRE: DurableObjectNamespace<Cofre>;
  ARQUIVO: DurableObjectNamespace<Arquivo>;
  /** Texto longo e sorteado: protege as senhas e assina o que chega da planilha. */
  SEGREDO?: string;
  /** Cria o primeiro administrador. Cada código vale uma vez. */
  CODIGO_INSTALACAO?: string;
  /** Opcional: "log2 de N, r, p" do scrypt. O padrão está em senhas.ts. */
  CUSTO_DA_SENHA?: string;
}

export const configurado = (env: Ambiente): boolean =>
  (env.SEGREDO ?? '').length >= 32 && (env.CODIGO_INSTALACAO ?? '').trim().length >= 12;
