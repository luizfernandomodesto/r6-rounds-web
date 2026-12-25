/**
 * As telas de mapas: o resultado de cada round de cada bomb, os bans e as últimas derrotas.
 *
 * Os rounds de um bomb são as mesmas linhas da Bomb Stats (`painelBombStats`), para somar igual ao número grande.
 */
import { CATALOGO, mapasConhecidos } from '../catalogo.ts';
import { passa } from '../filtros.ts';
import type { Dados, FiltroBase, Lado, MapaJogado, Opcoes, Resultado } from '../tipos.ts';

export interface RoundsDoBomb {
  lado: Lado;
  /** Nome completo, "(Bank) CEO". */
  bomb: string;
  /** Um por round, do mais antigo para o mais novo; null = sem W nem L marcado. */
  resultados: (Resultado | null)[];
}

/**
 * O resultado de cada round de cada bomb e lado do mapa. Só os bombs com pelo menos um round. Como o painel, deixa de
 * fora os bombs que a planilha não conta (o painel diz quantos são em `naoContados`).
 */
export function roundsDosBombs(dados: Dados, mapa: string, filtro: FiltroBase = {}, opcoes: Opcoes = {}): RoundsDoBomb[] {
  const nome = mapa.toLowerCase();
  const ok = passa(filtro);
  const doCatalogo = mapasConhecidos(dados, opcoes.catalogo ?? CATALOGO).find((m) => m.nome.toLowerCase() === nome);
  const perde = new Set(((opcoes.igualPlanilha ?? true) && doCatalogo?.bombsQueAPlanilhaPerde?.map((b) => b.toLowerCase())) || []);
  const posicoes = dados.rounds
    .map((_, i) => i)
    .filter((i) => {
      const r = dados.rounds[i]!;
      return r.mapa.toLowerCase() === nome && r.lado !== null && r.bomb !== '' && !perde.has(r.bomb.toLowerCase()) && ok(r);
    })
    .sort((a, b) => (dados.rounds[a]!.dia ?? 0) - (dados.rounds[b]!.dia ?? 0) || a - b);
  const lista = new Map<string, RoundsDoBomb>();
  for (const i of posicoes) {
    const r = dados.rounds[i]!;
    const k = `${r.lado}|${r.bomb}`.toLowerCase();
    let x = lista.get(k);
    if (!x) lista.set(k, (x = { lado: r.lado!, bomb: r.bomb, resultados: [] }));
    x.resultados.push(r.resultado);
  }
  return [...lista.values()];
}

export interface Banido {
  operador: string;
  /** Em quantos mapas jogados. */
  vezes: number;
}

export interface BansNoMapa {
  /** Mapas jogados que têm algum ban marcado naquele lado. */
  mapas: number;
  nossos: Banido[];
  deles: Banido[];
}

/** O que mais sai banido nos mapas jogados, em cada metade (a nossa no ataque e a nossa na defesa). */
export function bansDoMapa(jogos: readonly MapaJogado[]): Record<Lado, BansNoMapa> {
  const contar = (lado: Lado): BansNoMapa => {
    const nossos = new Map<string, number>();
    const deles = new Map<string, number>();
    let mapas = 0;
    for (const j of jogos) {
      const b = lado === 'atk' ? j.bansAtk : j.bansDef;
      let tem = false;
      for (const [lista, onde] of [[b.nossos, nossos], [b.deles, deles]] as const) {
        for (const op of new Set(lista.map((s) => s.toLowerCase()))) {
          // "-" é vaga sem ban e "?" é ban que ninguém viu: nenhum dos dois é personagem
          if (op === '' || op === '?' || op === '-') continue;
          onde.set(op, (onde.get(op) ?? 0) + 1);
          tem = true;
        }
      }
      if (tem) mapas++;
    }
    const ordenar = (m: Map<string, number>): Banido[] =>
      [...m].map(([operador, vezes]) => ({ operador, vezes })).sort((a, b) => b.vezes - a.vezes || a.operador.localeCompare(b.operador));
    return { mapas, nossos: ordenar(nossos), deles: ordenar(deles) };
  };
  return { atk: contar('atk'), def: contar('def') };
}

/** As posições em `dados.rounds` dos últimos rounds perdidos no mapa (null = em qualquer um), o mais novo primeiro. */
export function derrotasRecentes(dados: Dados, mapa: string | null, filtro: FiltroBase = {}, quantas = 3): number[] {
  const nome = mapa?.toLowerCase();
  const ok = passa(filtro);
  return dados.rounds
    .map((_, i) => i)
    .filter((i) => {
      const r = dados.rounds[i]!;
      return (nome === undefined ? r.mapa !== '' : r.mapa.toLowerCase() === nome) && r.situacao === 'normal' && r.resultado === 'L' && ok(r);
    })
    .sort((a, b) => (dados.rounds[b]!.dia ?? 0) - (dados.rounds[a]!.dia ?? 0) || b - a)
    .slice(0, quantas);
}
