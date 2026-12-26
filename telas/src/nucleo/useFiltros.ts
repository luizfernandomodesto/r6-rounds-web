import { useCallback, useEffect, useMemo, useState } from 'react';
import { escreverFiltros, type FiltrosComuns, lerFiltros, temFiltro } from './filtros';
import { semFiltros } from './pool';
import { navegar, useEndereco } from './rota';
import { usePool } from './usePool';

export interface FiltrosDaPagina {
  filtros: FiltrosComuns;
  mudar: (parte: Partial<FiltrosComuns>) => void;
  /** Tira os filtros comuns, os mapas escolhidos e os da tela que vierem em `daTela`; com um mapa por vez, o que está aberto continua. */
  limpar: (daTela?: readonly string[]) => void;
  tem: boolean;
}

/** Os filtros comuns, lidos do endereço. Mudou um, muda o endereço (sem criar entrada no histórico) e a página refaz as contas. */
export function useFiltrosComuns(): FiltrosDaPagina {
  const { caminho, busca } = useEndereco();
  const { umSo, escolhidos } = usePool();
  const filtros = useMemo(() => lerFiltros(busca), [busca]);
  const mudar = useCallback(
    (parte: Partial<FiltrosComuns>) => navegar(caminho + escreverFiltros({ ...lerFiltros(window.location.search), ...parte }, window.location.search), { trocar: true }),
    [caminho],
  );
  const limpar = useCallback(
    (daTela: readonly string[] = []) => {
      const p = new URLSearchParams(window.location.search);
      for (const id of daTela) p.delete(id);
      navegar(caminho + semFiltros(p.toString(), umSo ? escolhidos : []), { trocar: true });
    },
    [caminho, umSo, escolhidos],
  );
  return { filtros, mudar, limpar, tem: temFiltro(filtros) };
}

/**
 * Um filtro próprio de uma página (mapa, lado, bomb...): fica no endereço com o nome dado e não passa para as outras abas.
 * "" = sem escolha (o nome some do endereço).
 */
export function useFiltroDaPagina(nome: string): [string, (valor: string) => void] {
  const { caminho, busca } = useEndereco();
  const valor = useMemo(() => new URLSearchParams(busca).get(nome) ?? '', [busca, nome]);
  const mudar = useCallback(
    (novo: string) => {
      const p = new URLSearchParams(window.location.search);
      if (novo) p.set(nome, novo);
      else p.delete(nome);
      const texto = p.toString();
      navegar(caminho + (texto ? `?${texto}` : ''), { trocar: true });
    },
    [caminho, nome],
  );
  return [valor, mudar];
}

/** Quanto esperar a pessoa parar de digitar (ms). */
const ESPERA = 250;

/** Um texto digitado (a busca de uma tela): aparece na hora e vai para o endereço quando a pessoa para de digitar. */
export function useTextoDaPagina(nome: string): [string, (texto: string) => void] {
  const [noEndereco, gravar] = useFiltroDaPagina(nome);
  const [rascunho, setRascunho] = useState<{ base: string; texto: string } | null>(null);
  // o rascunho vale enquanto o endereço é o de quando ele começou, ou já é o dele; se mudar por fora (voltar), vale o endereço
  const vale = rascunho !== null && (rascunho.base === noEndereco || rascunho.texto.trim() === noEndereco);
  const texto = vale ? rascunho.texto : noEndereco;
  const pendente = texto.trim() !== noEndereco;
  useEffect(() => {
    if (!pendente) return;
    const relogio = window.setTimeout(() => {
      gravar(texto.trim());
      setRascunho({ base: texto.trim(), texto });
    }, ESPERA);
    return () => window.clearTimeout(relogio);
  }, [pendente, texto, gravar]);
  const mudar = useCallback((novo: string) => setRascunho({ base: noEndereco, texto: novo }), [noEndereco]);
  return [texto, mudar];
}
