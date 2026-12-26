import { DurableObject } from 'cloudflare:workers';
import type { CodigoDeErro } from '../shared/contrato';
import { formatoDoArquivo, MAXIMO_DO_ANEXO, type TipoDeAnexo } from '../shared/goals';
import type { Ambiente } from './ambiente';
import { lerFluxo, Recusa } from './pedido';

/** Quanto vai em cada linha. A entrega lê uma de cada vez: é isto que cada download parado segura na memória. */
const LINHA = 256 * 1024;

export interface Pedaco {
  /** Em que byte do arquivo ele começa. */
  inicio: number;
  tamanho: number;
  /** O tamanho do arquivo inteiro, dito no começo do envio. */
  total: number;
}
/** Até onde o arquivo já está guardado (e o que ele é, quando chega o começo), ou por que o pedaço não entrou. */
export type Recebido = { chegou: number; formato: { tipo: TipoDeAnexo; formato: string } | null } | { erro: CodigoDeErro };

/**
 * Um anexo de goal: um objeto por arquivo, fora do Banco, para um vídeo nem ocupar a memória dele nem travar a fila. Só
 * guarda e devolve bytes: quem confere a sessão, a visão e o tamanho é o Banco (anexos.ts), o único que chama daqui.
 */
export class Arquivo extends DurableObject<Ambiente> {
  /**
   * Um pedaço que ainda vinha a caminho quando o arquivo foi apagado não pode fazê-lo nascer de novo. Basta na memória: enquanto
   * o pedaço vem, o objeto não dorme, e se ele cair o pedaço cai junto.
   */
  private apagado = false;
  /** O pedaço que está vindo agora. */
  private vindo: AbortController | null = null;

  /** Guarda um pedaço inteiro, ou nada. O que já está guardado não muda: o mesmo pedaço de novo só responde que está aqui. */
  async receber(corpo: ReadableStream<Uint8Array> | null, { inicio, tamanho, total }: Pedaco): Promise<Recebido> {
    // os pedaços vêm um de cada vez: outro só começa quando a pessoa desistiu do anterior, que não fica ocupando a memória
    this.vindo?.abort();
    const este = (this.vindo = new AbortController());
    let bytes: Uint8Array;
    try {
      bytes = await lerFluxo(corpo, tamanho, { sinal: este.signal });
    } catch (erro) {
      // quem mandava foi embora no meio, ou mandou mais do que disse
      return { erro: erro instanceof Recusa ? erro.codigo : 'envio_incompleto' };
    } finally {
      if (this.vindo === este) this.vindo = null;
    }
    if (bytes.byteLength < tamanho) return { erro: 'envio_incompleto' };
    return this.ctx.storage.transactionSync((): Recebido => {
      if (this.apagado) return { erro: 'nao_existe' };
      const chegou = this.tamanho();
      if (inicio > chegou) return { erro: 'envio_incompleto' };
      if (inicio < chegou) return { chegou, formato: inicio === 0 ? formatoDoArquivo(this.linha(0).conteudo) : null };

      const formato = inicio === 0 ? formatoDoArquivo(bytes) : null;
      if (inicio === 0) {
        if (!formato) return { erro: 'tipo_de_arquivo' };
        if (total > MAXIMO_DO_ANEXO[formato.tipo]) return { erro: 'grande_demais' };
        this.ctx.storage.sql.exec('CREATE TABLE partes (inicio INTEGER PRIMARY KEY, conteudo BLOB NOT NULL)');
      }
      for (let i = 0; i < tamanho; i += LINHA) {
        this.ctx.storage.sql.exec('INSERT INTO partes (inicio, conteudo) VALUES (?, ?)', inicio + i, bytes.slice(i, i + LINHA).buffer);
      }
      return { chegou: inicio + tamanho, formato };
    });
  }

  /** Do byte "de" ao byte "ate", contando os dois. null = o arquivo não está mais aqui. */
  ler(de: number, ate: number): ReadableStream<Uint8Array> | null {
    if (this.apagado || ate >= this.tamanho()) return null;
    // com o tamanho dito, a resposta sai com Content-Length
    const { readable, writable } = new FixedLengthStream(ate - de + 1);
    void this.despejar(writable, de, ate);
    return readable;
  }

  /** Apaga tudo. Só depois que isto responde o Banco esquece o anexo; se falhar, ele tenta de novo. */
  async apagar(): Promise<void> {
    this.apagado = true;
    await this.ctx.storage.deleteAll();
  }

  /** Uma linha por vez, a próxima só depois que esta saiu: quem baixa devagar não enche a memória. */
  private async despejar(saida: WritableStream<Uint8Array>, de: number, ate: number): Promise<void> {
    const escritor = saida.getWriter();
    try {
      for (let onde = de; onde <= ate; ) {
        const { inicio, conteudo } = this.linha(onde);
        const parte = conteudo.subarray(onde - inicio, ate + 1 - inicio);
        await escritor.write(parte);
        onde += parte.byteLength;
      }
      await escritor.close();
    } catch (erro) {
      // quem baixava desistiu, ou o arquivo foi apagado no meio
      await escritor.abort(erro).catch(() => undefined);
    }
  }

  /** A linha em que este byte está. */
  private linha(byte: number): { inicio: number; conteudo: Uint8Array } {
    const [achada] = this.ctx.storage.sql
      .exec<{ inicio: number; conteudo: ArrayBuffer }>('SELECT inicio, conteudo FROM partes WHERE inicio <= ? ORDER BY inicio DESC LIMIT 1', byte)
      .toArray();
    if (!achada || byte >= achada.inicio + achada.conteudo.byteLength) throw new Error('falta um pedaço do arquivo');
    return { inicio: achada.inicio, conteudo: new Uint8Array(achada.conteudo) };
  }

  private tamanho(): number {
    // a tabela só nasce com o primeiro pedaço: sem nada gravado, a Cloudflare esquece o objeto
    const { sql } = this.ctx.storage;
    if (sql.exec("SELECT 1 AS sim FROM sqlite_master WHERE name = 'partes'").toArray().length === 0) return 0;
    return sql.exec<{ fim: number }>('SELECT inicio + length(conteudo) AS fim FROM partes ORDER BY inicio DESC LIMIT 1').toArray()[0]?.fim ?? 0;
  }
}
