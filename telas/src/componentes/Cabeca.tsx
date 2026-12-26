import type { ReactNode } from 'react';

/** O topo de cada tela: o título, uma linha embaixo e, na ponta direita, a troca de visão. Os filtros vêm na fila de baixo (ver Topo). */
export const Cabeca = ({ titulo, sub, lado, antes, children }: { titulo: string; sub?: ReactNode; lado?: ReactNode; antes?: ReactNode; children?: ReactNode }) => (
  <div className="cabeca">
    <div className="cabeca-t">
      {antes}
      <h1>{titulo}</h1>
      {sub && <p>{sub}</p>}
    </div>
    {lado && <div className="cabeca-acoes">{lado}</div>}
    {children}
  </div>
);
