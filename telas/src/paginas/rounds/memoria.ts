/**
 * Voltar para uma lista no mesmo lugar: antes de abrir um round, a lista guarda no histórico quantas linhas mostrava e
 * onde estava. O "voltar" (do site ou do navegador) devolve as duas coisas.
 */
import { useLayoutEffect, useState } from 'react';
import { navegar, useEndereco } from '../../nucleo/rota';

export const POR_VEZ = 25;

/** Quantas linhas mostra cada lista da tela (a tela de uma lista só usa o nome ''). */
type Linhas = Readonly<Record<string, number>>;

interface Lugar {
  linhas: Linhas;
  y: number;
}

interface Guardado {
  lista?: Lugar;
  daLista?: boolean;
}

const guardado = (): Guardado => (window.history.state as Guardado | null) ?? {};

/**
 * Quantas linhas a lista mostra, e o "mostrar mais". Filtro novo volta para o começo; `semMexer` são os nomes do endereço
 * que não são filtro (a linha aberta). Com mais de uma lista na tela, `de` e `maisDe` recebem o nome de cada uma.
 */
export function useLinhasDaLista(...semMexer: readonly string[]): {
  linhas: number;
  mais: () => void;
  de: (lista: string) => number;
  maisDe: (lista: string) => void;
  abrir: (para: string) => void;
} {
  const { caminho, busca } = useEndereco();
  const p = new URLSearchParams(busca);
  for (const nome of semMexer) p.delete(nome);
  const chave = `${caminho}?${p.toString()}`;
  const [estado, setEstado] = useState((): { chave: string; linhas: Linhas } => ({ chave, linhas: guardado().lista?.linhas ?? {} }));
  if (estado.chave !== chave) setEstado({ chave, linhas: {} });
  const linhas = estado.chave === chave ? estado.linhas : {};
  const de = (lista: string): number => linhas[lista] ?? POR_VEZ;
  const maisDe = (lista: string): void => setEstado({ chave, linhas: { ...linhas, [lista]: de(lista) + POR_VEZ } });

  useLayoutEffect(() => {
    const lugar = guardado().lista;
    if (lugar) window.scrollTo(0, lugar.y);
  }, []);

  return {
    linhas: de(''),
    mais: () => maisDe(''),
    de,
    maisDe,
    abrir: (para) => {
      window.history.replaceState({ lista: { linhas, y: window.scrollY } } satisfies Guardado, '');
      navegar(para, { estado: { daLista: true } satisfies Guardado });
    },
  };
}

/** Do round de volta para a lista: se veio dela, é o "voltar" do navegador (mesmo lugar). */
export function voltarParaALista(para: string): void {
  if (guardado().daLista) window.history.back();
  else navegar(para);
}

/** Trocar de round sem sair do lugar no histórico (anterior e próximo). */
export function irParaOutroRound(para: string): void {
  navegar(para, { trocar: true, estado: window.history.state });
}
