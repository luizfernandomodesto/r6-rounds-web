import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createTestHarness } from 'wrangler';
import { assinar, versaoDe } from '../ferramentas/assinar.ts';
import type { Remessa, RespostaChaveDeEnvio, RespostaDeErro, RespostaUsuarios } from '../shared/contrato';

export const CODIGO = 'codigo-de-teste-1234';
export const SENHA = 'girafa azul 42 nuvens';
const SITE = 'https://site.exemplo';

export interface Resposta<T = Record<string, unknown>> {
  status: number;
  corpo: T & Partial<RespostaDeErro>;
  cabecalhos: Headers;
}

const VARIAVEIS = {
  SEGREDO: 'segredo-dos-testes-0123456789-0123456789',
  CODIGO_INSTALACAO: CODIGO,
  CUSTO_DA_SENHA: '10,8,1', // leve: os testes fazem centenas de contas
};
const RAIZ = fileURLToPath(new URL('..', import.meta.url));

/**
 * O servidor de verdade (o mesmo programa que a Cloudflare roda), com a configuração de verdade e um banco vazio só deste
 * teste. A única diferença é a entrada, que deixa andar com o relógio (testes/entrada.ts).
 */
export async function subir(variaveis: Record<string, string> = {}) {
  const { unstable_readConfig: lerConfig } = await import('wrangler');
  const { compatibility_date, durable_objects, exports } = lerConfig({ config: `${RAIZ}wrangler.jsonc` });
  const harness = createTestHarness({
    root: `${RAIZ}testes`, // aqui não tem ".dev.vars": as variáveis são só as de cima
    workers: [
      { config: { name: 'teste', main: `${RAIZ}testes/entrada.ts`, compatibility_date: compatibility_date!, durable_objects, exports, vars: { ...VARIAVEIS, ...variaveis } } },
    ],
  });
  await harness.listen();

  const buscar = async (caminho: string, init: RequestInit = {}): Promise<Response> =>
    (await harness.fetch(SITE + caminho, { redirect: 'manual', ...init } as never)) as unknown as Response;
  const testar = async <T = unknown>(pedido: object): Promise<T> =>
    (await (await buscar('/__teste', { method: 'POST', body: JSON.stringify(pedido) })).json()) as T;

  const s = {
    harness,
    buscar,
    andar: (ms: number) => testar<number>({ andar: ms }),
    agora: () => testar<number>({}),
    faxina: () => testar({ faxina: true }),
    /** Daqui em diante, apagar o arquivo de um anexo dá erro (ou volta a funcionar). */
    apagarFalha: (falha: boolean) => testar({ apagarFalha: falha }),
    /** O que há dentro do objeto de um anexo. */
    async guardado(id: string): Promise<number> {
      const objeto = await harness.getWorker().getDurableObjectStorage('ARQUIVO', { name: id });
      const tem = (await objeto.exec("SELECT 1 FROM sqlite_master WHERE name = 'partes'")) as unknown[];
      if (!tem.length) return 0;
      const [linha] = (await objeto.exec('SELECT SUM(length(conteudo)) AS bytes FROM partes')) as unknown as { bytes: number | null }[];
      return linha!.bytes ?? 0;
    },
    sql: <T>(sql: string, ...valores: (string | number | null)[]) => testar<T[]>({ sql, valores }),
    aparelho: (ip = '198.51.100.1') => new Aparelho(buscar, ip),
    parar: () => harness.close(),
    /** Um administrador novo em folha, já dentro. */
    async instalar(login = 'chefe'): Promise<Aparelho> {
      const a = s.aparelho('198.51.100.200');
      const r = await a.post('/api/instalar', { codigo: CODIGO, nome: 'Dona Chefe', login, senha: SENHA });
      if (r.status !== 201) throw new Error(`instalar: ${r.status} ${JSON.stringify(r.corpo)}`);
      return a;
    },
    /** Uma pessoa cadastrada e aceita, já dentro. */
    async pessoa(chefe: Aparelho, login: string, nome = `Fulana ${login}`): Promise<Aparelho & { id: string }> {
      const a = s.aparelho(`203.0.113.${1 + (contador++ % 250)}`);
      await a.post('/api/cadastro', { papel: 'player', nome, login, senha: SENHA });
      const id = await s.idDe(chefe, login);
      await chefe.post(`/api/admin/usuarios/${id}/aceitar`);
      const r = await a.post('/api/entrar', { login, senha: SENHA });
      if (r.status !== 200) throw new Error(`pessoa: ${r.status} ${JSON.stringify(r.corpo)}`);
      return Object.assign(a, { id });
    },
    async idDe(chefe: Aparelho, login: string): Promise<string> {
      const { corpo } = await chefe.get<RespostaUsuarios>('/api/admin/usuarios');
      const achado = corpo.usuarios.find((u) => u.login === login);
      if (!achado) throw new Error(`sem ${login}`);
      return achado.id;
    },
    /** Faz o papel do script da planilha. */
    async planilha(chefe: Aparelho): Promise<Planilha> {
      const { corpo } = await chefe.post<RespostaChaveDeEnvio>('/api/admin/dados/chave');
      return new Planilha(buscar, corpo.chave, s.agora);
    },
  };
  return s;
}
export type Servidor = Awaited<ReturnType<typeof subir>>;
let contador = 0;

/** Um navegador: guarda os cookies e diz de onde veio. */
export class Aparelho {
  readonly cookies = new Map<string, string>();
  constructor(
    private readonly buscar: (caminho: string, init?: RequestInit) => Promise<Response>,
    public ip: string,
  ) {}

  get<T>(caminho: string, cabecalhos: Record<string, string> = {}): Promise<Resposta<T>> {
    return this.pedir<T>('GET', caminho, undefined, cabecalhos);
  }
  post<T>(caminho: string, corpo?: object, cabecalhos: Record<string, string> = {}): Promise<Resposta<T>> {
    return this.pedir<T>('POST', caminho, corpo, { Origin: SITE, 'Sec-Fetch-Site': 'same-origin', ...cabecalhos });
  }
  async cru(metodo: string, caminho: string, corpo?: object, cabecalhos: Record<string, string> = {}): Promise<Response> {
    const headers = new Headers({ 'CF-Connecting-IP': this.ip, 'CF-IPCountry': 'BR', ...cabecalhos });
    if (this.cookies.size) headers.set('Cookie', [...this.cookies].map(([n, v]) => `${n}=${v}`).join('; '));
    const bytes = corpo instanceof Uint8Array || corpo instanceof ReadableStream;
    if (corpo && !headers.has('Content-Type')) headers.set('Content-Type', bytes ? 'application/octet-stream' : 'application/json');
    const init = { method: metodo, headers, duplex: 'half', ...(corpo && { body: bytes ? (corpo as BodyInit) : JSON.stringify(corpo) }) };
    const r = await this.buscar(caminho, init);
    for (const linha of r.headers.getSetCookie()) {
      const [par = ''] = linha.split(';');
      const nome = par.slice(0, par.indexOf('='));
      const valor = par.slice(par.indexOf('=') + 1);
      if (/Max-Age=0/i.test(linha)) this.cookies.delete(nome);
      else this.cookies.set(nome, valor);
    }
    return r;
  }
  private async pedir<T>(metodo: string, caminho: string, corpo: object | undefined, cabecalhos: Record<string, string>): Promise<Resposta<T>> {
    const r = await this.cru(metodo, caminho, corpo, cabecalhos);
    const texto = await r.text();
    return { status: r.status, corpo: (texto ? JSON.parse(texto) : {}) as Resposta<T>['corpo'], cabecalhos: r.headers };
  }
}

export class Planilha {
  constructor(
    private readonly buscar: (caminho: string, init?: RequestInit) => Promise<Response>,
    public chave: string,
    private readonly agora: () => Promise<number>,
  ) {}

  async mandar<T = Record<string, unknown>>(remessa: Remessa | object | string | Uint8Array, mais: { hora?: number; numero?: string } = {}): Promise<Resposta<T>> {
    const corpo = remessa instanceof Uint8Array ? remessa : gzipSync(typeof remessa === 'string' ? remessa : JSON.stringify(remessa));
    return this.assinado<T>('/api/envio', corpo, mais);
  }
  conferir<T = Record<string, unknown>>(remessa: Remessa): Promise<Resposta<T>> {
    return this.assinado<T>('/api/envio/conferir', Buffer.from(JSON.stringify({ versao: versaoDe(JSON.stringify(remessa)) })));
  }
  async assinado<T>(caminho: string, corpo: Uint8Array, mais: { hora?: number; numero?: string } = {}, trocar: Record<string, string> = {}): Promise<Resposta<T>> {
    const cabecalhos = { ...assinar(this.chave, caminho, corpo, { hora: await this.agora(), ...mais }), ...trocar };
    const r = await this.buscar(caminho, { method: 'POST', headers: cabecalhos, body: corpo as BodyInit });
    return { status: r.status, corpo: (await r.json()) as Resposta<T>['corpo'], cabecalhos: r.headers };
  }
}

export const MINUTO = 60_000;
export const HORA = 60 * MINUTO;
export const DIA = 24 * HORA;
