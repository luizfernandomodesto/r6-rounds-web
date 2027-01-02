/** O que está escolhido na tela Stats, no endereço: dá para mandar o link. Os nomes são próprios: os filtros das outras telas são da planilha e não valem aqui. */
import { useCallback, useMemo } from 'react';
import type { Stats } from '../../../../shared/stats.ts';
import { marcadasEm } from '../../componentes/marcadas';
import { diaValido } from '../../nucleo/filtros';
import { navegar, useEndereco } from '../../nucleo/rota';
import type { Metrica, Recorte } from './contas';
import { bombsDoMapa } from './contas';
import { escolherEventos, etapasDe, type Evento, lerEventos, type Periodo, SO_INTERNACIONAIS } from './eventos';

export const NO_ENDERECO = { aba: 'sver', time: 'stime', mapa: 'smapa', bomb: 'sbomb', eventos: 'sev', etapa: 'sper', inicio: 'sde', fim: 'sate', lado: 'slado', ordem: 'sord' } as const;
export type Mudanca = Partial<Record<keyof typeof NO_ENDERECO, string>>;
/** O que "Clear Filters" tira: a aba e o time aberto ficam. */
const FILTROS = ['mapa', 'bomb', 'eventos', 'etapa', 'inicio', 'fim', 'lado'] as const;
export const SEM_FILTROS: Mudanca = Object.fromEntries(FILTROS.map((f) => [f, '']));

/** O mesmo endereço com outra escolha. O bomb é de um mapa: trocou o mapa, ele sai. */
export function buscaCom(busca: string, mudanca: Mudanca): string {
  const p = new URLSearchParams(busca);
  const tudo: Mudanca = 'mapa' in mudanca && !('bomb' in mudanca) ? { ...mudanca, bomb: '' } : mudanca;
  for (const [campo, valor] of Object.entries(tudo)) {
    const nome = NO_ENDERECO[campo as keyof Mudanca];
    if (valor) p.set(nome, valor);
    else p.delete(nome);
  }
  const texto = p.toString();
  return texto ? `?${texto}` : '';
}

export interface Escolhas {
  aba: string;
  time: string;
  lado: '' | 'atk' | 'def';
  ordem: string;
  /** Os eventos marcados, separados por vírgula; '' = todos. */
  marcados: string;
  periodo: Periodo;
  recorte: Recorte;
  /** Os eventos que contam, na ordem do ano. */
  contam: readonly Evento[];
  /** Todos os da fonte. */
  eventos: readonly Evento[];
  mudar: (mudanca: Mudanca) => void;
  /** O endereço com outra escolha, para os links. */
  para: (mudanca: Mudanca) => string;
}

/** O que não existe nos dados (um link velho, um nome errado) vale como nada escolhido. */
export function lerEscolhas(busca: string, stats: Stats | undefined): Omit<Escolhas, 'mudar' | 'para'> {
  const p = new URLSearchParams(busca);
  const ler = (campo: keyof typeof NO_ENDERECO): string => p.get(NO_ENDERECO[campo]) ?? '';
  const eventos = lerEventos(stats?.meta.eventos ?? []);
  const so = (valor: string, lista: readonly string[]): string => (lista.includes(valor) ? valor : '');
  const mapa = so(ler('mapa'), stats?.meta.mapas ?? []);
  const marcados = marcadasEm(ler('eventos')).filter((m) => eventos.some((e) => e.slug === m));
  const etapa = so(ler('etapa'), [...etapasDe(eventos), ...(eventos.some((e) => !e.etapa) ? [SO_INTERNACIONAIS] : [])]);
  const periodo = { etapa, inicio: etapa ? '' : diaValido(ler('inicio')), fim: etapa ? '' : diaValido(ler('fim')) };
  const contam = escolherEventos(eventos, marcados, periodo);
  const lado = ler('lado');
  return {
    aba: ler('aba'),
    time: stats && Object.hasOwn(stats.times, ler('time')) ? ler('time') : '',
    lado: lado === 'atk' || lado === 'def' ? lado : '',
    ordem: ler('ordem'),
    marcados: marcados.join(','),
    periodo,
    recorte: { mapa, bomb: stats && mapa ? so(ler('bomb'), bombsDoMapa(stats, mapa)) : '', eventos: contam.length === eventos.length ? null : new Set(contam.map((e) => e.slug)) },
    contam,
    eventos,
  };
}

export const metricaDoLado = (lado: Escolhas['lado']): Metrica => lado || 'geral';

export function useEscolhas(stats: Stats | undefined): Escolhas {
  const { caminho, busca } = useEndereco();
  const lidas = useMemo(() => lerEscolhas(busca, stats), [busca, stats]);
  const mudar = useCallback((mudanca: Mudanca) => navegar(caminho + buscaCom(window.location.search, mudanca), { trocar: true }), [caminho]);
  const para = useCallback((mudanca: Mudanca) => caminho + buscaCom(busca, mudanca), [caminho, busca]);
  return { ...lidas, mudar, para };
}
