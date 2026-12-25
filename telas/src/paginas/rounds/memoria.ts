/**
 * Voltar para uma lista no mesmo lugar: antes de abrir um round, a lista guarda no histórico quantas linhas mostrava e
 * onde estava. O "voltar" (do site ou do navegador) devolve as duas coisas.
 */
import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { navegar, useEndereco } from '../../nucleo/rota';

export const POR_VEZ = 25;

/** Quantas linhas mostra cada lista da tela (a tela de uma lista só usa o nome ''). */
type Linhas = Readonly<Record<string, number>>;

interface Lugar {
  linhas: Linhas;
  y: number;
  /** O ponto da tabela que rola dentro da caixa dela, para baixo e para o lado. */
  dentro?: readonly [number, number] | undefined;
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
  /** Para a caixa que rola por dentro, se a tela tiver uma: o "voltar" devolve também o lugar dela. */
  caixa: RefObject<HTMLDivElement | null>;
} {
  const { caminho, busca } = useEndereco();
  const caixa = useRef<HTMLDivElement>(null);
  const p = new URLSearchParams(busca);
  for (const nome of semMexer) p.delete(nome);
  const chave = `${caminho}?${p.toString()}`;
  const [estado, setEstado] = useState((): { chave: string; linhas: Linhas } => ({ chave, linhas: guardado().lista?.linhas ?? {} }));
  // filtro novo não deixa nada guardado; no "voltar" para esta mesma tela, valem as linhas de antes
  if (estado.chave !== chave) setEstado({ chave, linhas: guardado().lista?.linhas ?? {} });
  const linhas = estado.chave === chave ? estado.linhas : {};
  const de = (lista: string): number => linhas[lista] ?? POR_VEZ;
  const maisDe = (lista: string): void => setEstado({ chave, linhas: { ...linhas, [lista]: de(lista) + POR_VEZ } });

  useLayoutEffect(() => {
    const lugar = guardado().lista;
    if (!lugar) return;
    if (lugar.dentro) caixa.current?.scrollTo(lugar.dentro[1], lugar.dentro[0]);
    window.scrollTo(0, lugar.y);
  }, [chave]);

  return {
    linhas: de(''),
    mais: () => maisDe(''),
    de,
    maisDe,
    abrir: (para) => {
      const c = caixa.current;
      window.history.replaceState({ lista: { linhas, y: window.scrollY, dentro: c ? [c.scrollTop, c.scrollLeft] : undefined } } satisfies Guardado, '');
      navegar(para, { estado: { daLista: true } satisfies Guardado });
    },
    caixa,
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
