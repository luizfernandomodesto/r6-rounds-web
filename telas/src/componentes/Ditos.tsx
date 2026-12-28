import { Fragment, type ReactNode } from 'react';

/** Uma escolha em palavras, com a foto do jogador ou a logo do personagem quando é um deles (pedido do analista). */
export interface Dito {
  texto: string;
  imagem?: ReactNode;
}

export const UmDito = ({ dito }: { dito: Dito }) =>
  dito.imagem ? (
    <span className="dito">
      {dito.imagem}
      {dito.texto}
    </span>
  ) : (
    <>{dito.texto}</>
  );

/** "Bank, Border". */
export const Ditos = ({ lista }: { lista: readonly Dito[] }) =>
  lista.map((d, i) => (
    <Fragment key={d.texto}>
      {i > 0 && ', '}
      <UmDito dito={d} />
    </Fragment>
  ));
