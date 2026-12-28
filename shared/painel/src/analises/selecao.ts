/** Quais rounds entram, quais linhas da Kill Timings são de cada um, e os mapas jogados em ordem. */
import { escolhido, passa } from '../filtros.ts';
import { qualAba, type AbaRecebida } from '../leitura.ts';
import type { Dados, Dia, Evento, Round } from '../tipos.ts';
import { limpo, tituloNormal } from '../valores.ts';
import type { Cobertura, EventoComOponente, FiltroDeAnalise, MotivoDeDuvida } from './tipos.ts';

/** Posições em `dados.rounds` dos rounds jogados (com mapa) que passam no filtro, na ordem da planilha. */
export function roundsDaAnalise(dados: Dados, filtro: FiltroDeAnalise = {}): number[] {
  const ok = passa(filtro);
  const mapa = escolhido(filtro.mapa);
  const bomb = escolhido(filtro.bomb);
  const lista: number[] = [];
  dados.rounds.forEach((r, i) => {
    if (r.mapa === '' || r.situacao !== 'normal' || !ok(r)) return;
    if (mapa !== null && r.mapa.toLowerCase() !== mapa) return;
    if (bomb !== null && r.bomb.toLowerCase() !== bomb) return;
    if (filtro.lado && r.lado !== filtro.lado) return;
    lista.push(i);
  });
  return lista;
}

/** "Preenchido", como na aba Individual Stats: alguma célula de kills escrita (até "?") ou alguém morto. */
export function temKills(r: Round): boolean {
  return r.kills.some((k) => k !== null) || r.mortes.some((d) => d === 1);
}

/**
 * Posição em `dados.jogadores` do jogador pedido (pelo nome ou por um apelido dos títulos).
 * null = nenhum pedido ("" ou "All"); -1 = o nome não é de ninguém, e o filtro não deixa passar nada.
 */
export function posicaoDoJogador(dados: Dados, nome: string | null | undefined): number | null {
  const t = escolhido(nome);
  if (t === null) return null;
  const n = dados.jogadores.findIndex((j) => j.nome.toLowerCase() === t);
  return n >= 0 ? n : dados.jogadores.findIndex((j) => j.apelidos.some((a) => a.toLowerCase() === t));
}

/** O vídeo e o segundo de um link do YouTube. */
export function videoDoLink(url: string): { video: string; t: number } | null {
  const video = /(?:[?&]v=|youtu\.be\/|\/live\/)([\w-]{6,})/.exec(url)?.[1];
  if (!video) return null;
  return { video, t: Number(/[?&#]t=(\d+)/.exec(url)?.[1] ?? 0) };
}

const chave = (dia: Dia | null, adversario: string, mapa: string, n: number | null): string =>
  `${dia}|${adversario}|${mapa}|${n}`.toLowerCase();

/**
 * Para cada round, as posições em `dados.eventos` das linhas dele, na ordem da aba.
 * Vale o que a leitura já ligou. O que ficou sem round (o mesmo time e mapa duas vezes no dia, com o link
 * apontando para o momento da kill) é ligado pelo vídeo: o último round do mesmo vídeo que começa antes.
 */
export function eventosPorRound(dados: Dados): number[][] {
  const lista: number[][] = dados.rounds.map(() => []);
  let porChave: Map<string, number[]> | null = null;
  dados.eventos.forEach((e, i) => {
    let r = e.round;
    if (r === null) {
      porChave ??= indicePorChave(dados);
      r = peloVideo(dados, e, porChave.get(chave(e.dia, e.adversario, e.mapa, e.numero)) ?? []);
    }
    if (r !== null) lista[r]?.push(i);
  });
  return lista;
}

function indicePorChave(dados: Dados): Map<string, number[]> {
  const m = new Map<string, number[]>();
  dados.rounds.forEach((r, i) => {
    const k = chave(r.dia, r.adversario, r.mapa, r.numero);
    const l = m.get(k);
    if (l) l.push(i);
    else m.set(k, [i]);
  });
  return m;
}

function peloVideo(dados: Dados, e: Evento, candidatos: number[]): number | null {
  const daKill = videoDoLink(e.url);
  if (!daKill) return null;
  let melhor: { i: number; t: number } | null = null;
  for (const i of candidatos) {
    const doRound = videoDoLink(dados.rounds[i]?.url ?? '');
    if (!doRound || doRound.video !== daKill.video || doRound.t > daKill.t) continue;
    if (!melhor || doRound.t > melhor.t) melhor = { i, t: doRound.t };
  }
  return melhor?.i ?? null;
}

/** Um mapa jogado, com os rounds dele. */
export interface JogoDeMapa {
  dia: Dia | null;
  adversario: string;
  mapa: string;
  /** Posições em `dados.rounds`. */
  rounds: number[];
}

/**
 * Os mapas jogados, do mais antigo para o mais novo, tirados da aba dos rounds (dia + adversário + mapa;
 * o número do round voltando atrás separa dois mapas iguais no mesmo dia). É a mesma regra de `roundsDeCadaMapa`.
 */
export function jogosDeMapa(dados: Dados): JogoDeMapa[] {
  const abertos = new Map<string, JogoDeMapa>();
  const todos: JogoDeMapa[] = [];
  dados.rounds.forEach((r, i) => {
    if (r.dia === null || r.mapa === '' || r.situacao !== 'normal') return;
    const k = `${r.dia}|${r.adversario}|${r.mapa}`.toLowerCase();
    let jogo = abertos.get(k);
    const anterior = jogo ? dados.rounds[jogo.rounds.at(-1) as number] : undefined;
    // número que volta atrás = outro mapa. Igual ao anterior é o mesmo round refeito, no mesmo mapa.
    if (!jogo || (r.numero !== null && anterior?.numero != null && r.numero < anterior.numero)) {
      jogo = { dia: r.dia, adversario: r.adversario, mapa: r.mapa, rounds: [] };
      abertos.set(k, jogo);
      todos.push(jogo);
    }
    jogo.rounds.push(i);
  });
  // Mesmo dia: fica a ordem das linhas da aba, que vai do mais antigo para o mais novo.
  return todos.sort((a, b) => (a.dia ?? 0) - (b.dia ?? 0) || (a.rounds[0] ?? 0) - (b.rounds[0] ?? 0));
}

const TITULOS_DO_OPONENTE = ['opponent', 'oponente'];

/**
 * Lê a coluna "Opponent" da Kill Timings, se ela existir (o nome de quem matou ou de quem morreu),
 * e devolve os dados com `oponente` nas linhas que têm (com "?", só `oponenteNaoLido`). Sem a coluna, devolve os mesmos dados.
 * `abas` é o mesmo que vai para `lerPlanilha`.
 */
export function anexarOponentes(dados: Dados, abas: Readonly<Record<string, AbaRecebida>>): Dados {
  const achada = Object.entries(abas).find(([nome]) => qualAba(nome) === 'eventos')?.[1];
  if (!achada) return dados;
  const { linhas, primeira } = 'linhas' in achada ? { linhas: achada.linhas, primeira: achada.primeiraLinha } : { linhas: achada, primeira: 1 };
  for (let em = 0; em < Math.min(linhas.length, 200); em++) {
    const titulos = (linhas[em] ?? []).map(tituloNormal);
    const col = titulos.findIndex((t) => TITULOS_DO_OPONENTE.includes(t));
    if (col < 0 || !(titulos.includes('player') || titulos.includes('jogador'))) continue;
    const porLinha = new Map<number, string>();
    for (let i = em + 1; i < linhas.length; i++) {
      const nome = limpo((linhas[i] ?? [])[col]);
      if (nome !== '') porLinha.set(primeira + i, nome);
    }
    return {
      ...dados,
      eventos: dados.eventos.map((e): EventoComOponente => {
        const oponente = porLinha.get(e.linha);
        if (oponente === undefined) return e;
        return oponente === '?' ? { ...e, oponenteNaoLido: true } : { ...e, oponente };
      }),
    };
  }
  return dados;
}

export function oponenteDe(e: Evento): string | null {
  return (e as EventoComOponente).oponente ?? null;
}

/** Alguém matou ou morreu ali, mas o nome não foi lido ("?"). A célula vazia é outra coisa: não houve adversário. */
export const oponenteNaoLido = (e: Evento): boolean => (e as EventoComOponente).oponenteNaoLido === true;

/** Junta a cobertura de uma conta. */
export class Contador {
  private rounds = 0;
  private usados = 0;
  private readonly motivos: Partial<Record<MotivoDeDuvida, number>> = {};

  somar(usado: boolean, porque: readonly MotivoDeDuvida[] = []): void {
    this.rounds++;
    if (usado) this.usados++;
    else for (const m of porque) this.motivos[m] = (this.motivos[m] ?? 0) + 1;
  }

  pronta(): Cobertura {
    return { rounds: this.rounds, usados: this.usados, motivos: { ...this.motivos } };
  }
}
