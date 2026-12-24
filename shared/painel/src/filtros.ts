/** Os filtros, com as mesmas regras das fórmulas da planilha. */
import type { Dia, FiltroBase, Peso, Periodo, Tier, Tiers } from './tipos.ts';
import { lerDia, limpo } from './valores.ts';

const TODOS: Tiers = { 1: true, 2: true, 3: true };

/** O que uma linha precisa ter para passar no filtro. */
export interface Filtravel {
  dia: Dia | null;
  adversario: string;
  adversarioNaCelula?: string;
  tier: Tier | null;
}

/** "All" e vazio querem dizer "todos" nas listas suspensas da planilha. */
export function escolhido(v: string | null | undefined): string | null {
  const t = (v ?? '').trim();
  return t === '' || t.toLowerCase() === 'all' ? null : t.toLowerCase();
}

export function noPeriodo(f: Periodo): (dia: Dia | null) => boolean {
  const ini = lerDia(f.inicio) ?? Number.NEGATIVE_INFINITY;
  const fim = lerDia(f.fim) ?? Number.POSITIVE_INFINITY;
  // Linha sem data vale 0 na planilha: some assim que há um começo.
  return (dia) => (dia ?? 0) >= ini && (dia ?? 0) <= fim;
}

/** Os adversários escolhidos, em minúsculas. Vazio = todos os que têm nome. */
function nomesEscolhidos(f: FiltroBase): Set<string> {
  return new Set([f.adversario ?? '', ...(f.adversarios ?? [])].map((n) => limpo(n).toLowerCase()).filter(Boolean));
}

function valor(p: Peso): number {
  return typeof p === 'number' ? p : p ? 1 : 0;
}

/**
 * O peso de cada linha: 0 = fora.
 * - Com a caixinha do adversário ligada, vale 1 para os adversários escolhidos, e o tier é ignorado.
 *   Sem nome escolhido, valem todos os que têm nome.
 * - Desligada, vale o peso do tier. Linha sem tier fica de fora.
 * `nomeExato` compara com o nome como está na célula (com tab ou espaço sobrando não casa).
 */
export function pesoDaLinha(f: FiltroBase, nomeExato = false): (l: Filtravel) => number {
  const dentro = noPeriodo(f);
  if (f.porAdversario) {
    const nomes = nomesEscolhidos(f);
    if (!nomes.size) return (l) => (dentro(l.dia) && l.adversario !== '' ? 1 : 0);
    return (l) => {
      const dele = nomeExato ? (l.adversarioNaCelula ?? l.adversario) : l.adversario;
      return dentro(l.dia) && nomes.has(dele.toLowerCase()) ? 1 : 0;
    };
  }
  const t = f.tiers ?? TODOS;
  const pesos: Record<Tier, number> = { 1: valor(t[1]), 2: valor(t[2]), 3: valor(t[3]) };
  return (l) => (l.tier !== null && dentro(l.dia) ? pesos[l.tier] : 0);
}

/** Só diz se a linha entra (as abas Bomb, Strats e Individual não usam o peso, só se ele é maior que 0). */
export function passa(f: FiltroBase, nomeExato = false): (l: Filtravel) => boolean {
  const peso = pesoDaLinha(f, nomeExato);
  return (l) => peso(l) > 0;
}
