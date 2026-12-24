import type { ReactNode } from 'react';

/** O topo de cada tela: título, uma linha embaixo e, à direita, o que filtra. */
export const Cabeca = ({ titulo, sub, lado, antes, meio }: { titulo: string; sub?: ReactNode; lado?: ReactNode; antes?: ReactNode; meio?: ReactNode }) => (
  <div className="cabeca">
    <div className="cabeca-t">
      {antes}
      <h1>{titulo}</h1>
      {sub && <p>{sub}</p>}
    </div>
    {/* um controle entre o título e os filtros (no celular ele desce para uma linha só dele) */}
    {meio}
    {lado && <div className="cabeca-acoes">{lado}</div>}
  </div>
);
