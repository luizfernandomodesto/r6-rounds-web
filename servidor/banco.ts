import { DurableObject } from 'cloudflare:workers';
import type { TipoDeEvento } from '../shared/contrato';
import type { Ambiente } from './ambiente';
import { apagarArquivos, marcarEsquecidos } from './anexos';
import { acertarChaves } from './chaves';
import { PASSOS } from './esquema';
import { criarRotas } from './rotas';
import { DIA } from './tempo';

const GUARDA_DO_REGISTRO = { dias: 365, linhas: 5000, deGoals: 1000, aParte: 1000 };
/** Cada clique no progresso de um goal é uma linha: elas são contadas à parte, para não empurrar para fora quem entrou e quem foi bloqueado. */
const DE_GOALS = "('criou_goal', 'mudou_goal', 'apagou_goal')";
/** Os que vão para a tabela "registro_a_parte" (o motivo está em esquema.ts). */
const A_PARTE: ReadonlySet<TipoDeEvento> = new Set<TipoDeEvento>([
  'trocou_logo', 'tirou_logo', 'mudou_logo_de_time', 'adicionou_time', 'apagou_time', 'mudou_nome_de_time', 'restaurou_nome_de_time',
  'gerou_chave_partidas', 'chave_partidas_desligada', 'mudou_filtro_partidas', 'pausou_partidas', 'retomou_partidas', 'releu_partidas', 'desfez_partidas', 'partidas_falharam', 'partidas_voltaram',
  'gerou_chave_stats', 'chave_stats_desligada', 'stats_recebidos', 'stats_recusados', 'voltou_stats', 'retomou_stats',
]);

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
      acertarChaves(this);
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
    const { id } = this.um<{ id: number }>(
      'INSERT INTO registro (quando, tipo, quem, alvo, pais, detalhe) VALUES (?, ?, ?, ?, ?, ?) RETURNING id',
      this.agora(),
      tipo,
      dados.quem ?? null,
      dados.alvo ?? null,
      dados.pais ?? null,
      dados.detalhe ? JSON.stringify(dados.detalhe) : null,
    )!;
    if (!A_PARTE.has(tipo)) return;
    // o id vem da fila do registro (que nunca repete um): é o que mantém a ordem quando as duas tabelas são lidas juntas
    this.rodar('INSERT INTO registro_a_parte SELECT * FROM registro WHERE id = ?', id);
    this.rodar('DELETE FROM registro WHERE id = ?', id);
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
      this.rodar('DELETE FROM registro_a_parte WHERE quando < ?', agora - GUARDA_DO_REGISTRO.dias * DIA);
      this.rodar('DELETE FROM registro_a_parte WHERE id <= (SELECT id FROM registro_a_parte ORDER BY id DESC LIMIT 1 OFFSET ?)', GUARDA_DO_REGISTRO.aParte);
    });
  }
}
