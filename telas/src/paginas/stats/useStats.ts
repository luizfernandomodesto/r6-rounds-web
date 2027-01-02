import { useCallback, useEffect, useState } from 'react';
import type { AvisoDosStats, Stats } from '../../../../shared/stats.ts';
import { buscar, comoErro, type ErroDaApi } from '../../nucleo/api';

export interface StatsNaTela {
  stats: Stats;
  conferidaEm: number;
  /** Só vem para o administrador. */
  aviso: AvisoDosStats | null;
}

/**
 * Os últimos baixados, só na memória: são centenas de KB, e quem volta à tela pergunta "mudou?" em vez de baixar de novo. Só aparecem
 * depois que o servidor responde que esta conta vê exatamente esta versão (ela muda com o que está escondido).
 */
let guardados: { etag: string; stats: Stats } | null = null;

async function baixar(): Promise<StatsNaTela> {
  const antes = guardados;
  const r = await buscar('/api/stats', antes ? { cabecalhos: { 'If-None-Match': antes.etag } } : {});
  const stats = r.status === 304 && antes ? antes.stats : ((await r.json()) as Stats);
  const etag = r.headers.get('ETag');
  guardados = etag === null ? null : { etag, stats };
  return { stats, conferidaEm: Number(r.headers.get('X-Conferida-Em')), aviso: r.headers.get('X-Aviso') as AvisoDosStats | null };
}

/** `aVista`: as abas que a conta vê. Mudou, pede de novo: o servidor manda outros dados. */
export function useStats(aVista: string): { naTela: StatsNaTela | null; erro: ErroDaApi | null; recarregar: () => void } {
  const [naTela, setNaTela] = useState<StatsNaTela | null>(null);
  const [erro, setErro] = useState<ErroDaApi | null>(null);
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let vale = true;
    baixar().then(
      (veio) => {
        if (!vale) return;
        setNaTela(veio);
        setErro(null);
      },
      (e: unknown) => vale && setErro(comoErro(e)),
    );
    return () => {
      vale = false;
    };
  }, [aVista, vez]);
  return { naTela, erro, recarregar: useCallback(() => setVez((n) => n + 1), []) };
}
