/**
 * A tela de um mapa: a série por treino, o resultado de cada round de cada bomb, os bans e as últimas derrotas.
 *
 * Cada conta usa as mesmas linhas do painel da planilha que mostra o número grande, para somar igual a ele:
 * a série, as da Homepage (`painelHomepage`); os rounds de um bomb, as da Bomb Stats (`painelBombStats`).
 */
import { CATALOGO, mapasConhecidos } from '../catalogo.ts';
import { passa, pesoDaLinha } from '../filtros.ts';
import type { Dados, Dia, FiltroBase, Lado, MapaJogado, Opcoes, Resultado } from '../tipos.ts';
import { jogosDeMapa } from './selecao.ts';

export interface Parcial {
  w: number;
  n: number;
}

export interface TreinoNoMapa {
  dia: Dia | null;
  adversario: string;
  /** Rounds ganhos e jogados em cada lado; null = o placar do lado está vazio. */
  atk: Parcial | null;
  def: Parcial | null;
  /** Primeiros duelos ganhos e marcados no treino. */
  duelos: Parcial;
}

const chave = (dia: Dia | null, adversario: string): string => `${dia}|${adversario}`.toLowerCase();

/** Um ponto por treino do mapa, do mais antigo para o mais novo. */
export function serieDoMapa(dados: Dados, mapa: string, filtro: FiltroBase = {}): TreinoNoMapa[] {
  const nome = mapa.toLowerCase();
  const peso = pesoDaLinha(filtro, true);
  const treinos = new Map<string, TreinoNoMapa>();
  const novo = (dia: Dia | null, adversario: string): TreinoNoMapa => {
    const k = chave(dia, adversario);
    let t = treinos.get(k);
    if (!t) treinos.set(k, (t = { dia, adversario, atk: null, def: null, duelos: { w: 0, n: 0 } }));
    return t;
  };
  const lado = (antes: Parcial | null, p: number, w: number, l: number): Parcial => ({ w: (antes?.w ?? 0) + p * w, n: (antes?.n ?? 0) + p * (w + l) });
  // a aba Homepage vem do mais novo para o mais antigo
  for (const m of [...dados.mapas].reverse()) {
    const p = peso(m);
    if (p === 0 || m.mapa.toLowerCase() !== nome) continue;
    const t = novo(m.dia, m.adversario);
    if (m.atk) t.atk = lado(t.atk, p, m.atk.nos, m.atk.eles);
    if (m.def) t.def = lado(t.def, p, m.def.nos, m.def.eles);
  }
  for (const jogo of jogosDeMapa(dados)) {
    if (jogo.mapa.toLowerCase() !== nome) continue;
    for (const i of jogo.rounds) {
      const r = dados.rounds[i]!;
      const p = peso(r);
      if (p === 0 || r.duelo === null || r.lado === null) continue;
      const t = novo(r.dia, r.adversario);
      t.duelos.n += p;
      if (r.duelo === 'OPK') t.duelos.w += p;
    }
  }
  return [...treinos.values()].sort((a, b) => (a.dia ?? 0) - (b.dia ?? 0));
}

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

/** As posições em `dados.rounds` dos últimos rounds perdidos no mapa, o mais novo primeiro. */
export function derrotasRecentes(dados: Dados, mapa: string, filtro: FiltroBase = {}, quantas = 3): number[] {
  const nome = mapa.toLowerCase();
  const ok = passa(filtro);
  return dados.rounds
    .map((_, i) => i)
    .filter((i) => {
      const r = dados.rounds[i]!;
      return r.mapa.toLowerCase() === nome && r.situacao === 'normal' && r.resultado === 'L' && ok(r);
    })
    .sort((a, b) => (dados.rounds[b]!.dia ?? 0) - (dados.rounds[a]!.dia ?? 0) || b - a)
    .slice(0, quantas);
}
