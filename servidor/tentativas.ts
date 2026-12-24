import type { Banco } from './banco';
import { Recusa } from './pedido';

export interface Limite {
  chave: string;
  maximo: number;
  /** De quanto em quanto tempo a conta zera. */
  janela: number;
}

/**
 * Conta uma tentativa em cada limite, antes de fazer a conta da senha: mil pedidos ao mesmo tempo não passam na frente da
 * contagem. Se algum já estourou, recusa e não conta (nem gasta gravação do plano grátis).
 */
export function contarTentativa(b: Banco, limites: Limite[], aoTravar?: () => void): void {
  const agora = b.agora();
  const linhas = limites.map((l) => b.um<{ vezes: number; ate: number }>('SELECT vezes, ate FROM tentativas WHERE chave = ? AND ate > ?', l.chave, agora));
  const espera = Math.max(0, ...linhas.map((linha, i) => (linha && linha.vezes >= limites[i]!.maximo ? linha.ate - agora : 0)));
  if (espera > 0) throw new Recusa('muitas_tentativas', { espera: Math.ceil(espera / 1000) });
  b.transacao(() => {
    limites.forEach((l, i) => {
      b.rodar(
        `INSERT INTO tentativas (chave, vezes, ate) VALUES (?1, 1, ?2)
         ON CONFLICT DO UPDATE SET vezes = IIF(ate > ?3, vezes + 1, 1), ate = IIF(ate > ?3, ate, ?2)`,
        l.chave,
        agora + l.janela,
        agora,
      );
      if ((linhas[i]?.vezes ?? 0) + 1 === l.maximo) aoTravar?.();
    });
  });
}

/** Deu certo: a tentativa não conta mais. */
export function devolverTentativa(b: Banco, limites: Limite[]): void {
  for (const l of limites) b.rodar('UPDATE tentativas SET vezes = MAX(vezes - 1, 0) WHERE chave = ?', l.chave);
}

export function esquecerTentativas(b: Banco, chave: string): void {
  b.rodar('DELETE FROM tentativas WHERE chave = ?', chave);
}
