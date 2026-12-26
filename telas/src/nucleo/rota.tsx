import { type AnchorHTMLAttributes, type MouseEvent, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { classes } from '../componentes/classes';
import { useVisao } from './visao';

/** O endereço da página, sem biblioteca: caminho ("/round-tracker") e busca ("?de=2031-01-05"). */
export interface Endereco {
  caminho: string;
  busca: string;
}

const MUDOU = 'endereco-mudou';
let ultimo: Endereco = { caminho: '/', busca: '' };

function ler(): Endereco {
  const { pathname, search } = window.location;
  if (ultimo.caminho !== pathname || ultimo.busca !== search) ultimo = { caminho: pathname, busca: search };
  return ultimo;
}

function ouvir(avisar: () => void): () => void {
  window.addEventListener('popstate', avisar);
  window.addEventListener(MUDOU, avisar);
  return () => {
    window.removeEventListener('popstate', avisar);
    window.removeEventListener(MUDOU, avisar);
  };
}

export const useEndereco = (): Endereco => useSyncExternalStore(ouvir, ler);

/**
 * Vai para outro endereço do site sem recarregar. `trocar` não cria entrada no histórico: é o que os filtros usam,
 * para o "voltar" do navegador voltar de página, não desfazer caixinha por caixinha. `parada`: a rolagem fica onde está.
 */
export function navegar(para: string, { trocar = false, parada = trocar, estado = null }: { trocar?: boolean; parada?: boolean; estado?: unknown } = {}): void {
  const atual = window.location.pathname + window.location.search;
  if (para === atual) return;
  if (trocar) window.history.replaceState(estado, '', para);
  else window.history.pushState(estado, '', para);
  window.dispatchEvent(new Event(MUDOU));
  if (!parada) window.scrollTo(0, 0);
}

/** Clique comum num link de dentro do site: troca a página sem recarregar. Ctrl+clique e afins seguem como link normal. */
export function cliqueDeDentro(evento: MouseEvent<HTMLAnchorElement>): boolean {
  return evento.button === 0 && !evento.defaultPrevented && !evento.metaKey && !evento.ctrlKey && !evento.shiftKey && !evento.altKey;
}

type PropsDoLink = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  para: string;
  /** Um atalho que só serve para ir (como "All rounds"): some se a tela de lá está escondida para esta conta. */
  some?: boolean;
  /** O link muda a tela em que ele está (como marcar um mapa na lista): ele fica no mesmo lugar da janela, em vez de ir ao alto. */
  parada?: boolean;
};

/** Um link de dentro do site. Se a tela de lá está escondida para esta conta, o que ele mostra continua, sem ser link. */
export function Link({ para, some = false, parada = false, onClick, children, ...resto }: PropsDoLink) {
  const { abre } = useVisao();
  if (!abre(para)) return some ? null : <span className={classes('linha-item', resto.className)} aria-current={resto['aria-current']}>{children}</span>;
  return (
    <a
      href={para}
      onClick={(evento) => {
        onClick?.(evento);
        if (!cliqueDeDentro(evento)) return;
        evento.preventDefault();
        if (!parada) return navegar(para);
        // o que muda em cima não tira do lugar a linha tocada (o Safari não segura sozinho); se ela saiu da página, volta ao alto
        const tocado = evento.currentTarget;
        const alto = () => tocado.getBoundingClientRect().top;
        const antes = alto();
        flushSync(() => navegar(para, { parada }));
        if (tocado.isConnected) window.scrollBy(0, alto() - antes);
        else window.scrollTo(0, 0);
      }}
      {...resto}
    >
      {children}
    </a>
  );
}
