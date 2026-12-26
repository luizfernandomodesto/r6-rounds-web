import { DurableObject } from 'cloudflare:workers';
import type { TipoDeEvento } from '../shared/contrato';
import type { Ambiente } from './ambiente';
import { apagarArquivos, marcarEsquecidos } from './anexos';
import { PASSOS } from './esquema';
import { criarRotas } from './rotas';
import { DIA } from './tempo';

const GUARDA_DO_REGISTRO = { dias: 365, linhas: 5000, deGoals: 1000 };
/** Cada clique no progresso de um goal é uma linha: elas são contadas à parte, para não empurrar para fora quem entrou e quem foi bloqueado. */
const DE_GOALS = "('criou_goal', 'mudou_goal', 'apagou_goal')";

type Valor = string | number | ArrayBuffer | null;
type LinhaDoBanco = Record<string, Valor>;

/**
 * O banco e as regras. Existe um só no mundo, e ele atende um pedido de cada vez: entre dois "await" ninguém passa na
 * frente. Por isso toda regra delicada (a conta do dono, o primeiro administrador, gravar a remessa) é escrita numa
 * função sem "await", dentro de uma transação.
 */
export class Banco extends DurableObject<Ambiente> {
  readonly ambiente: Ambiente;
  private readonly rotas: ReturnType<typeof criarRotas>;

  constructor(ctx: DurableObjectState, env: Ambiente) {
    super(ctx, env);
    this.ambiente = env;
    this.rotas = criarRotas(this);
    void ctx.blockConcurrencyWhile(async () => {
      this.atualizarEsquema();
      if ((await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(this.agora() + DIA);
    });
  }

  override fetch(pedido: Request): Response | Promise<Response> {
    return this.rotas.fetch(pedido, this.ambiente);
  }

  /** A faxina de uma vez por dia. */
  override async alarm(): Promise<void> {
    this.faxina();
    await this.ctx.storage.setAlarm(this.agora() + DIA);
    await apagarArquivos(this);
  }

  /** (os testes trocam esta função para "passar o tempo") */
  agora(): number {
    return Date.now();
  }

  // ---- atalhos do SQL

  todos<T extends LinhaDoBanco>(sql: string, ...valores: Valor[]): T[] {
    return this.ctx.storage.sql.exec<T>(sql, ...valores).toArray();
  }

  um<T extends LinhaDoBanco>(sql: string, ...valores: Valor[]): T | null {
    return this.todos<T>(sql, ...valores)[0] ?? null;
  }

  rodar(sql: string, ...valores: Valor[]): void {
    this.ctx.storage.sql.exec(sql, ...valores);
  }

  /** Tudo ou nada: se "fazer" der erro, nada do que ele escreveu fica. */
  transacao<T>(fazer: () => T): T {
    return this.ctx.storage.transactionSync(fazer);
  }

  lerAjuste(chave: string): string | null {
    return this.um<{ valor: string }>('SELECT valor FROM ajustes WHERE chave = ?', chave)?.valor ?? null;
  }

  gravarAjuste(chave: string, valor: string | null): void {
    if (valor === null) this.rodar('DELETE FROM ajustes WHERE chave = ?', chave);
    else this.rodar('INSERT INTO ajustes (chave, valor) VALUES (?1, ?2) ON CONFLICT DO UPDATE SET valor = ?2', chave, valor);
  }

  /** Uma linha no registro que o administrador vê. Nunca recebe senha, código nem o que alguém digitou errado. */
  anotar(tipo: TipoDeEvento, dados: { quem?: string; alvo?: string; pais?: string | null; detalhe?: Record<string, string | number> } = {}): void {
    this.rodar(
      'INSERT INTO registro (quando, tipo, quem, alvo, pais, detalhe) VALUES (?, ?, ?, ?, ?, ?)',
      this.agora(),
      tipo,
      dados.quem ?? null,
      dados.alvo ?? null,
      dados.pais ?? null,
      dados.detalhe ? JSON.stringify(dados.detalhe) : null,
    );
  }

  // ---- manutenção

  private atualizarEsquema(): void {
    this.rodar('PRAGMA foreign_keys = ON');
    this.transacao(() => {
      this.rodar('CREATE TABLE IF NOT EXISTS esquema (passo INTEGER PRIMARY KEY)');
      const feitos = this.um<{ n: number }>('SELECT COUNT(*) AS n FROM esquema')!.n;
      PASSOS.slice(feitos).forEach((passo, i) => {
        this.rodar(passo);
        this.rodar('INSERT INTO esquema (passo) VALUES (?)', feitos + i);
      });
    });
  }

  faxina(): void {
    const agora = this.agora();
    this.transacao(() => {
      this.rodar('DELETE FROM sessoes WHERE expira_em <= ?', agora);
      this.rodar('DELETE FROM links_de_senha WHERE expira_em <= ?', agora);
      this.rodar('DELETE FROM tentativas WHERE ate <= ?', agora);
      this.rodar('DELETE FROM numeros_usados WHERE ate <= ?', agora);
      marcarEsquecidos(this, agora - DIA);
      this.rodar('DELETE FROM registro WHERE quando < ?', agora - GUARDA_DO_REGISTRO.dias * DIA);
      for (const [quais, linhas] of [[`NOT IN ${DE_GOALS}`, GUARDA_DO_REGISTRO.linhas], [`IN ${DE_GOALS}`, GUARDA_DO_REGISTRO.deGoals]] as const) {
        this.rodar(`DELETE FROM registro WHERE tipo ${quais} AND id <= (SELECT id FROM registro WHERE tipo ${quais} ORDER BY id DESC LIMIT 1 OFFSET ?)`, linhas);
      }
    });
  }
}
