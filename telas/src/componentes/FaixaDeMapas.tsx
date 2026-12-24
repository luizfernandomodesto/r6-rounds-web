import { useEffect, useRef } from 'react';
import { useT } from '../nucleo/lingua';
import { Link } from '../nucleo/rota';
import { usePool } from '../nucleo/usePool';
import { mapas as T } from '../textos/mapas';
import { IconeGrafico } from './Icones';
import { Miniatura } from './Miniatura';

/** Os mapas com foto, em fila, com "Overview" (todos juntos) na frente. mapa null = "Overview" é a escolha. */
export function FaixaDeMapas({ mapa, todos, doMapa }: { mapa: string | null | undefined; todos: string; doMapa: (mapa: string) => string }) {
  const t = useT();
  const { paraAbrir } = usePool();
  const seletor = useRef<HTMLElement>(null);
  // no celular a faixa rola de lado: o mapa escolhido fica à vista
  useEffect(() => {
    const faixa = seletor.current;
    const atual = faixa?.querySelector<HTMLElement>('[aria-current]');
    if (faixa && atual) faixa.scrollLeft = atual.offsetLeft - (faixa.clientWidth - atual.offsetWidth) / 2;
  }, [mapa]);
  return (
    <nav className="seletor" aria-label={t(T.mapa)} ref={seletor}>
      <Link some para={todos} aria-current={mapa === null ? 'page' : undefined}>
        <IconeGrafico />
        <span>{t(T.todosOsMapas)}</span>
      </Link>
      {paraAbrir.map((m) => (
        <Link key={m} para={doMapa(m)} aria-current={m === mapa ? 'page' : undefined}>
          <Miniatura mapa={m} tamanho="mini" />
          <span>{m}</span>
        </Link>
      ))}
    </nav>
  );
}
