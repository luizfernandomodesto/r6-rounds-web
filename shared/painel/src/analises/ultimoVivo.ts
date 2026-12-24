/**
 * Último vivo: os rounds em que o nosso time ficou com um jogador só.
 * Com quatro mortes, é quem não morreu (não precisa de relógio). Com cinco, é o último a morrer: precisa
 * da hora de todas as kills e mortes do round, sem empate no fim.
 * Sem a ordem, os rounds de cinco mortes ficam de fora (e quase todos são derrotas): enquanto houver algum,
 * "ganhos sobre vezes" de um jogador parece muito melhor do que é. A tela só mostra essa parte com semSaber = 0.
 * As vitórias aqui não são a coluna 1vX: essa é marcada à mão na planilha e vai junto, em `umContraX`.
 */
import type { Media } from '../paineis/killTimings.ts';
import type { Dados } from '../tipos.ts';
import { parte } from '../valores.ts';
import { linhaDoTempo, type LanceDoRound, type LinhaDoTempo } from './linhaDoTempo.ts';
import { eventosPorRound, roundsDaAnalise, temKills } from './selecao.ts';
import type { FiltroDeAnalise } from './tipos.ts';

export interface UltimoVivoDoJogador {
  jogador: string;
  /** Rounds em que foi o último vivo. */
  vezes: number;
  /** vezes / rounds em que se sabe quem foi o último. Com 5 jogadores, o esperado seria 0,2. */
  parte: number;
  /** Desses, quantos o time ganhou e perdeu. Com rounds sem saber (semSaber > 0) a conta puxa para as vitórias. */
  ganhos: number;
  perdidos: number;
  /** Rounds com quatro mortes em que só ele ficou vivo. Não depende de relógio: a contagem é sempre certa. */
  sobreviveuSozinho: number;
  /** Ficou vivo e o round foi perdido. */
  sobreviveuEPerdeu: number;
  /** Sem nenhuma kill dele no round inteiro. */
  semKill: number;
  /** Kills dele depois de ficar sozinho, por round (só rounds com a ordem certa). */
  killsSozinho: Media;
  /** Soma da coluna 1vX nos rounds do filtro. */
  umContraX: number;
}

export interface PainelUltimoVivo {
  /** Rounds do filtro com kills preenchidas (sem "?"). */
  rounds: number;
  /** Os que ficaram com um vivo ou nenhum. */
  comUmOuNenhum: number;
  /** Desses, quantos o time ganhou e perdeu (conta certa: não depende de saber quem foi o último). */
  ganhos: number;
  perdidos: number;
  /** Desses, quantos sem saber quem foi o último (cinco mortes sem a ordem). */
  semSaber: number;
  jogadores: UltimoVivoDoJogador[];
}

/** O lance em que ele ficou sozinho: a morte do penúltimo companheiro. */
function ficouSozinho(linha: LinhaDoTempo, mortesAntes: number): LanceDoRound | null {
  const mortes = linha.lances.filter((l) => l.tipo === 'morte');
  return mortes[mortesAntes - 1] ?? null;
}

export function painelUltimoVivo(dados: Dados, filtro: FiltroDeAnalise = {}, porRound = eventosPorRound(dados)): PainelUltimoVivo {
  const n = dados.jogadores.length;
  const soma = dados.jogadores.map(() => ({ vezes: 0, ganhos: 0, perdidos: 0, sobreviveuSozinho: 0, sobreviveuEPerdeu: 0, semKill: 0, kills: 0, comOrdem: 0, umContraX: 0 }));
  let rounds = 0;
  let comUmOuNenhum = 0;
  let semSaber = 0;
  let ganhos = 0;
  let perdidos = 0;
  for (const i of roundsDaAnalise(dados, filtro)) {
    const r = dados.rounds[i]!;
    soma.forEach((s, p) => (s.umContraX += r.umContraX[p] ?? 0));
    if (!temKills(r) || r.kills.includes('?')) continue;
    rounds++;
    const mortes = r.mortes.reduce((s, x) => s + x, 0);
    if (n < 2 || mortes < n - 1) continue;
    comUmOuNenhum++;
    if (r.resultado === 'W') ganhos++;
    else if (r.resultado === 'L') perdidos++;
    const linha = linhaDoTempo(dados, i, porRound[i] ?? []);
    let quem: number | null = null;
    if (mortes === n - 1) quem = r.mortes.findIndex((m) => m === 0);
    else if (linha.ordem) {
      const ultima = linha.lances.filter((l) => l.tipo === 'morte');
      const fim = ultima.at(-1);
      // duas mortes no mesmo segundo no fim: não dá para saber quem ficou
      if (fim && ultima.at(-2)?.grupo !== fim.grupo) quem = fim.jogador;
    }
    const s = quem === null ? undefined : soma[quem];
    if (quem === null || !s) {
      semSaber++;
      continue;
    }
    s.vezes++;
    if (r.resultado === 'W') s.ganhos++;
    else if (r.resultado === 'L') s.perdidos++;
    if (mortes === n - 1) s.sobreviveuSozinho++;
    if (mortes === n - 1 && r.resultado === 'L') s.sobreviveuEPerdeu++;
    if (r.kills[quem] === 0 || r.kills[quem] === null) s.semKill++;
    if (!linha.ordem) continue;
    const marco = ficouSozinho(linha, n - 1);
    if (!marco) continue;
    const dele = linha.lances.filter((l) => l.tipo === 'kill' && l.jogador === quem);
    // kill no mesmo segundo em que ficou sozinho: não dá para saber se foi antes
    if (dele.some((l) => l.grupo === marco.grupo)) continue;
    s.comOrdem++;
    s.kills += dele.filter((l) => l.grupo > marco.grupo).length;
  }
  const sabidos = comUmOuNenhum - semSaber;
  return {
    rounds,
    comUmOuNenhum,
    ganhos,
    perdidos,
    semSaber,
    jogadores: soma.map((s, p) => ({
      jogador: dados.jogadores[p]?.nome ?? '',
      vezes: s.vezes,
      parte: parte(s.vezes, sabidos),
      ganhos: s.ganhos,
      perdidos: s.perdidos,
      sobreviveuSozinho: s.sobreviveuSozinho,
      sobreviveuEPerdeu: s.sobreviveuEPerdeu,
      semKill: s.semKill,
      killsSozinho: { quantos: s.comOrdem, media: s.comOrdem === 0 ? null : s.kills / s.comOrdem },
      umContraX: s.umContraX,
    })),
  };
}
