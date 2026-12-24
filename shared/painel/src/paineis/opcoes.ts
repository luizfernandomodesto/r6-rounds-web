/** O que vai nas listas de escolha dos filtros. */
import { CATALOGO, mapasConhecidos } from '../catalogo.ts';
import { noPeriodo } from '../filtros.ts';
import type { Dados, Dia, MapaDoCatalogo, Opcoes, Periodo } from '../tipos.ts';

/** Os adversários com mapa jogado no período, do mais novo para o mais antigo (a ordem da Homepage). */
export function adversariosDoPeriodo(dados: Dados, periodo: Periodo = {}): string[] {
  const dentro = noPeriodo(periodo);
  const vistos = new Map<string, string>();
  for (const m of dados.mapas) {
    if (m.adversario === '' || !dentro(m.dia)) continue;
    const k = m.adversario.toLowerCase();
    if (!vistos.has(k)) vistos.set(k, m.adversario);
  }
  return [...vistos.values()];
}

/** Os mapas e os bombs de cada um, na ordem da planilha. */
export function mapasEBombs(dados: Dados, opcoes: Opcoes = {}): MapaDoCatalogo[] {
  return mapasConhecidos(dados, opcoes.catalogo ?? CATALOGO);
}

/** O primeiro e o último dia com mapa ou round, para começar os filtros. */
export function periodoDosDados(dados: Dados): { inicio: Dia; fim: Dia } | null {
  let inicio = Number.POSITIVE_INFINITY;
  let fim = Number.NEGATIVE_INFINITY;
  for (const lista of [dados.mapas, dados.rounds]) {
    for (const { dia } of lista) {
      if (dia === null) continue;
      if (dia < inicio) inicio = dia;
      if (dia > fim) fim = dia;
    }
  }
  return inicio <= fim ? { inicio, fim } : null;
}
