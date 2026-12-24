/** Quanto da planilha dá para usar em cada análise, para a tela avisar ("de N rounds"). */
import type { Dados } from '../tipos.ts';
import { linhaDoTempo } from './linhaDoTempo.ts';
import { eventosPorRound, oponenteDe, roundsDaAnalise, temKills } from './selecao.ts';
import type { FiltroDeAnalise, MotivoDeDuvida } from './tipos.ts';

export interface CoberturaDosDados {
  /** Rounds jogados no filtro. */
  rounds: number;
  comKills: number;
  comAbertura: number;
  /** Com kills preenchidas e linhas na Kill Timings (ou zero kills e mortes). */
  comEventos: number;
  /** Com as contas de vivos fechando (sem olhar a hora). */
  comContagemCerta: number;
  /** Com a hora de todas as kills e mortes, em ordem. */
  comOrdem: number;
  /** Os dois: é deles que saem "situação" e "mapa de duelos". */
  comSituacao: number;
  comOperador: number;
  /** Rounds com o nome do adversário em alguma linha. */
  comOponente: number;
  motivos: Partial<Record<MotivoDeDuvida, number>>;
}

export function coberturaDosDados(dados: Dados, filtro: FiltroDeAnalise = {}, porRound = eventosPorRound(dados)): CoberturaDosDados {
  const c: CoberturaDosDados = {
    rounds: 0, comKills: 0, comAbertura: 0, comEventos: 0, comContagemCerta: 0, comOrdem: 0, comSituacao: 0,
    comOperador: 0, comOponente: 0, motivos: {},
  };
  for (const i of roundsDaAnalise(dados, filtro)) {
    const r = dados.rounds[i]!;
    c.rounds++;
    if (r.duelo !== null) c.comAbertura++;
    if (r.operadores.some((o) => o !== '' && o !== '?')) c.comOperador++;
    const eventos = porRound[i] ?? [];
    if (eventos.some((e) => oponenteDe(dados.eventos[e]!) !== null)) c.comOponente++;
    if (!temKills(r)) continue;
    c.comKills++;
    const linha = linhaDoTempo(dados, i, eventos);
    if (!linha.motivos.includes('sem-eventos')) c.comEventos++;
    if (linha.contagem) c.comContagemCerta++;
    if (linha.ordem) c.comOrdem++;
    if (linha.ordem && linha.contagem) c.comSituacao++;
    for (const m of linha.motivos) c.motivos[m] = (c.motivos[m] ?? 0) + 1;
  }
  return c;
}
