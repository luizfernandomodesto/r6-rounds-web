import { chaveDoTime } from '../shared/times';

/** Só o que isto usa do banco: os testes rodam no SQLite do Node, sem o servidor. */
interface Consultas {
  todos: (sql: string) => Record<string, unknown>[];
  rodar: (sql: string, ...valores: string[]) => void;
}

/** Ao ligar: um apelido novo em shared/times.ts muda a chave do time, e a logo e o nome guardados (logos.ts) têm que ir junto. */
export function acertarChaves(b: Consultas): void {
  for (const tabela of ['logos', 'times', 'nomes_dos_times']) {
    for (const { chave, nome } of b.todos(`SELECT DISTINCT chave, nome FROM ${tabela}`) as { chave: string; nome: string }[]) {
      const certa = chaveDoTime(nome);
      // (já há outra com a chave certa: a de antes fica na lista de People, como "fora da planilha")
      if (certa !== chave) b.rodar(`UPDATE OR IGNORE ${tabela} SET chave = ? WHERE chave = ?`, certa, chave);
    }
  }
}
