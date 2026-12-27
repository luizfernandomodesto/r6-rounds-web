import { type CSSProperties, Fragment, type HTMLAttributes, type ReactNode } from 'react';
import type { Quadrado } from '../../../shared/visao';
import { arrumar, paraOCss } from '../nucleo/grade';
import { useVisao } from '../nucleo/visao';

/** O lugar de cada quadrado na tela larga (a partir de 1200 px) e na média (de 900 a 1199 px). No celular é um embaixo do outro. */
export interface Molde {
  larga: string;
  media: string;
}

/** A letra é a do molde. Um lugar que é de mais de um quadrado aparece se a conta vê algum deles. */
export type QuadroDaGrade = readonly [letra: string, quadrado: Quadrado | readonly Quadrado[], conteudo: ReactNode];

interface Props extends HTMLAttributes<HTMLDivElement> {
  molde: Molde;
  /** Na ordem de leitura. */
  quadros: readonly QuadroDaGrade[];
  antes?: ReactNode;
}

/** Os quadrados de uma tela, só os que esta conta vê. */
export function Grade({ molde, quadros, antes, style, ...resto }: Props) {
  const { ve } = useVisao();
  const aVista = quadros.filter(([, quadrado, conteudo]) => conteudo && [quadrado].flat().some(ve));
  if (aVista.length === 0) return null;
  const letras = new Set(aVista.map(([letra]) => letra));
  const areas = { '--larga': paraOCss(arrumar(molde.larga, letras)), '--media': paraOCss(arrumar(molde.media, letras)) } as CSSProperties;
  return (
    <div {...resto} style={{ ...style, ...areas }}>
      {antes}
      {aVista.map(([letra, , conteudo]) => (
        <Fragment key={letra}>{conteudo}</Fragment>
      ))}
    </div>
  );
}
