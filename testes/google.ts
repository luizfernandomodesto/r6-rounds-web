/**
 * Um Google de mentira para rodar google/site.gs aqui. As abas só têm os métodos de LEITURA que o script precisa: se ele
 * chamar qualquer outra coisa (escrever, formatar, filtrar...), o teste quebra dizendo qual foi.
 */
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { gzipSync } from 'node:zlib';

export interface Celula {
  texto: string;
  links?: string[];
  formula?: string;
}
export type Folha = (string | Celula)[][];
export interface Pedido {
  url: string;
  caminho: string;
  cabecalhos: Record<string, string>;
  corpo: Buffer;
}
type Resposta = { codigo: number; texto: string } | 'caiu';

function soEstes<T extends object>(nome: string, objeto: T): T {
  return new Proxy(objeto, {
    get(alvo, chave) {
      if (typeof chave === 'symbol' || chave in alvo) return Reflect.get(alvo, chave) as unknown;
      throw new Error(`o script chamou ${nome}.${chave}(), que não devia`);
    },
  });
}

// o Google devolve bytes com sinal
const comSinal = (b: Uint8Array): number[] => [...new Int8Array(b.buffer, b.byteOffset, b.byteLength)];
const deBytes = (b: number[]): Buffer => Buffer.from(Int8Array.from(b).buffer);

export class Google {
  readonly pedidos: Pedido[] = [];
  readonly avisos: string[] = [];
  readonly perguntas: string[] = [];
  readonly propriedades = new Map<string, string>();
  readonly menu: [string, string][] = [];
  /** O que a pessoa digita nas caixinhas, em ordem; null = clicou em cancelar. */
  digitar: (string | null)[] = [];
  responder: (p: Pedido) => Resposta = () => ({ codigo: 200, texto: '{}' });
  relogios: { funcao: string; minutos: number }[] = [];
  ocupada = false;
  /** Chamada quando o script solta a trava. */
  aoSoltar: () => void = () => undefined;
  celulasLidas = 0;
  agora = Date.now();
  /** Quanto demora uma leitura inteira da planilha, em milissegundos. */
  demora = 0;
  /** Quantas vezes o script pediu ao Google estas duas, que são as mais demoradas. */
  readonly pedidas = { getRuns: 0, getFormulas: 0 };
  private comecou = 0;
  private cortado = false;
  private readonly contexto: vm.Context;

  constructor(readonly abas: Record<string, Folha>) {
    const relogio = (): number => this.agora;
    class Data extends Date {
      constructor(v?: number) {
        super(v ?? relogio());
      }
      static override now = relogio;
    }
    this.contexto = vm.createContext({ Date: Data, ...this.servicos() });
    vm.runInContext(readFileSync(fileURLToPath(new URL('../google/site.gs', import.meta.url)), 'utf8'), this.contexto);
  }

  rodar<T = unknown>(funcao: string): T {
    this.comecou = this.agora;
    this.cortado = false;
    try {
      return vm.runInContext(`${funcao}()`, this.contexto) as T;
    } catch (erro) {
      if (this.cortado) return undefined as T;
      throw erro;
    }
  }

  /**
   * O relógio anda. Aos 6 minutos o Google corta o script ali mesmo, sem catch nem finally. Aqui eles rodam (não dá para
   * evitar), mas depois do corte nada do que o script faz vale: não guarda, não apaga e não avisa.
   */
  private andar(): void {
    this.agora += this.demora;
    if (this.agora - this.comecou < 6 * 60_000) return;
    this.agora = this.comecou + 6 * 60_000;
    this.cortado = true;
    throw new Error('Exceeded maximum execution time');
  }

  private servicos(): Record<string, unknown> {
    const blob = (dado: string | Buffer) => {
      const bytes = Buffer.from(dado as string);
      return soEstes('Blob', { getBytes: () => comSinal(bytes), cru: () => bytes });
    };
    const botoes = { OK: 'ok', CANCEL: 'cancelar' };
    const ui = soEstes('Ui', {
      Button: botoes,
      ButtonSet: { OK: 'ok', OK_CANCEL: 'ok_cancelar' },
      alert: (titulo: string, texto: string) => {
        if (!this.cortado) this.avisos.push(`${titulo}: ${texto}`);
      },
      prompt: (titulo: string) => {
        this.perguntas.push(titulo);
        const digitado = this.digitar.shift() ?? null;
        return { getSelectedButton: () => (digitado === null ? botoes.CANCEL : botoes.OK), getResponseText: () => digitado ?? '' };
      },
      createMenu: () => {
        const m = {
          addItem: (nome: string, funcao: string) => (this.menu.push([nome, funcao]), m),
          addSeparator: () => m,
          addToUi: () => undefined,
        };
        return m;
      },
    });
    const planilha = soEstes('Spreadsheet', {
      getSheets: () => {
        this.andar();
        return Object.entries(this.abas).map(([nome, folha]) => this.aba(nome, folha));
      },
      toast: () => undefined,
      getSpreadsheetTimeZone: () => 'America/Sao_Paulo',
    });
    return {
      SpreadsheetApp: soEstes('SpreadsheetApp', { getActive: () => planilha, getUi: () => ui }),
      PropertiesService: soEstes('PropertiesService', {
        getUserProperties: () =>
          soEstes('Properties', {
            getProperty: (n: string) => this.propriedades.get(n) ?? null,
            setProperty: (n: string, v: string) => {
              if (Buffer.byteLength(v) > 9 * 1024) throw new Error('propriedade grande demais'); // o limite do Google
              if (!this.cortado) this.propriedades.set(n, v);
            },
            deleteProperty: (n: string) => {
              if (!this.cortado) this.propriedades.delete(n);
            },
          }),
      }),
      LockService: { getDocumentLock: () => ({ tryLock: () => !this.ocupada, releaseLock: () => this.aoSoltar() }) },
      ScriptApp: soEstes('ScriptApp', {
        getProjectTriggers: () => this.relogios.map((r) => ({ getHandlerFunction: () => r.funcao, r })),
        deleteTrigger: (g: { r: unknown }) => void (this.relogios = this.relogios.filter((r) => r !== g.r)),
        newTrigger: (funcao: string) => ({
          timeBased: () => ({
            everyMinutes: (minutos: number) => {
              if (![1, 5, 10, 15, 30].includes(minutos)) throw new Error('o Google não aceita');
              return { create: () => void this.relogios.push({ funcao, minutos }) };
            },
          }),
        }),
      }),
      Utilities: soEstes('Utilities', {
        DigestAlgorithm: { SHA_256: 'sha256' },
        getUuid: () => randomUUID(),
        newBlob: (dado: string) => blob(dado),
        gzip: (b: { cru(): Buffer }) => blob(gzipSync(b.cru())),
        Charset: { UTF_8: 'utf8' },
        computeDigest: (_: string, dado: number[] | string, letras?: string) => {
          if (typeof dado === 'string' && letras !== 'utf8') throw new Error('sem o UTF_8 o Google estraga os acentos');
          return comSinal(createHash('sha256').update(typeof dado === 'string' ? dado : deBytes(dado)).digest());
        },
        computeHmacSha256Signature: (texto: string, chave: string) => comSinal(createHmac('sha256', chave).update(texto).digest()),
        formatDate: (d: Date, _: string, formato: string) => {
          const [ano, MM, dd, HH, mm] = d.toISOString().split(/\D/) as [string, string, string, string, string];
          return formato.replace(/MM|dd|yy|HH|mm/g, (p) => ({ MM, dd, yy: ano.slice(2), HH, mm })[p]!);
        },
      }),
      UrlFetchApp: soEstes('UrlFetchApp', {
        fetch: (url: string, o: { method: string; contentType: string; payload: number[]; headers: Record<string, string>; muteHttpExceptions: boolean; followRedirects: boolean }) => {
          if (o.method !== 'post' || !o.muteHttpExceptions || o.followRedirects) throw new Error('pedido diferente do combinado');
          const pedido = { url, caminho: new URL(url).pathname, cabecalhos: { ...o.headers, 'Content-Type': o.contentType }, corpo: deBytes(o.payload) };
          this.pedidos.push(pedido);
          const r = this.responder(pedido);
          if (r === 'caiu') throw new Error('Address unavailable');
          return { getResponseCode: () => r.codigo, getContentText: () => r.texto };
        },
      }),
    };
  }

  private aba(nome: string, folha: Folha) {
    const largura = Math.max(0, ...folha.map((l) => l.length));
    const celula = (l: number, c: number): Celula => {
      const v = folha[l]?.[c] ?? '';
      return typeof v === 'string' ? { texto: v } : v;
    };
    return soEstes(`Sheet(${nome})`, {
      getName: () => nome,
      getLastRow: () => folha.length,
      getLastColumn: () => largura,
      getRange: (linha: number, coluna: number, linhas: number, colunas: number) => {
        if (linha < 1 || coluna < 1 || linhas < 1 || colunas < 1) throw new Error('intervalo vazio: o Google daria erro aqui');
        const mapa = <T>(f: (c: Celula) => T): T[][] =>
          Array.from({ length: linhas }, (_, l) => Array.from({ length: colunas }, (__, c) => f(celula(linha - 1 + l, coluna - 1 + c))));
        return soEstes('Range', {
          getDisplayValues: () => {
            this.celulasLidas += linhas * colunas;
            return mapa((c) => c.texto);
          },
          getFormulas: () => {
            this.pedidas.getFormulas++;
            return mapa((c) => c.formula ?? '');
          },
          getRichTextValues: () =>
            mapa((c) => ({
              getLinkUrl: () => (c.links?.length === 1 ? c.links[0] : null),
              getRuns: () => {
                this.pedidas.getRuns++;
                return (c.links ?? []).map((l) => ({ getLinkUrl: () => l }));
              },
            })),
        });
      },
    });
  }
}
