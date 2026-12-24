import { useEffect, useRef } from 'react';
import { IconeGrafico } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { usePool } from '../../nucleo/usePool';
import { useVisao } from '../../nucleo/visao';
import { mapas as T } from '../../textos/mapas';

/** Os mapas com foto, com "Overview" (todos juntos) na frente. null = "Overview" é a escolha. */
export function SeletorDeMapa({ mapa }: { mapa: string | null | undefined }) {
  const t = useT();
  const { busca } = useEndereco();
  const { paraAbrir } = usePool();
  const { ve } = useVisao();
  const seletor = useRef<HTMLElement>(null);
  // no celular o seletor rola de lado: o mapa escolhido fica à vista
  useEffect(() => {
    const faixa = seletor.current;
    const atual = faixa?.querySelector<HTMLElement>('[aria-current]');
    if (faixa && atual) faixa.scrollLeft = atual.offsetLeft - (faixa.clientWidth - atual.offsetWidth) / 2;
  }, [mapa]);
  // sem as telas de um mapa, não há o que escolher
  if (!ve('mapas')) return null;
  return (
    <nav className="seletor" aria-label={t(T.mapa)} ref={seletor}>
      <Link some para={enderecoCom(CAMINHOS.todosOsMapas, busca)} aria-current={mapa === null ? 'page' : undefined}>
        <IconeGrafico />
        <span>{t(T.todosOsMapas)}</span>
      </Link>
      {paraAbrir.map((m) => (
        <Link key={m} para={enderecoCom(CAMINHOS.mapas, busca, { mapa: m })} aria-current={m === mapa ? 'page' : undefined}>
          <Miniatura mapa={m} tamanho="mini" />
          <span>{m}</span>
        </Link>
      ))}
    </nav>
  );
}
