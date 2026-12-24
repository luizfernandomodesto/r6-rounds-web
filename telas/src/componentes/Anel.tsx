import type { ReactNode } from 'react';

export interface ParteDoAnel {
  v: number;
  /** Cor do arco: w (verde), d (cinza) ou l (rosa). */
  cor: 'w' | 'd' | 'l';
}

/** O anel da resposta principal. `rotulo` é lido por leitor de tela; `children` vai no meio. */
export function Anel({ partes, raio = 84, espessura = 16, rotulo, children }: { partes: readonly ParteDoAnel[]; raio?: number; espessura?: number; rotulo: string; children: ReactNode }) {
  const volta = 2 * Math.PI * raio;
  const tamanho = (raio + espessura / 2) * 2;
  const c = tamanho / 2;
  const total = partes.reduce((s, p) => s + p.v, 0) || 1;
  const comValor = partes.filter((p) => p.v > 0);
  const arcos = comValor.map((p, i) => {
    const comprimento = (p.v / total) * volta;
    // o arco começa onde os de antes acabam, com uma fresta entre um e outro
    const antes = (comValor.slice(0, i).reduce((s, q) => s + q.v, 0) / total) * volta;
    const visivel = Math.max(comprimento - 4, 0.5);
    return <circle key={p.cor} cx={c} cy={c} r={raio} fill="none" className={`arco ${p.cor}`} strokeWidth={espessura} strokeDasharray={`${visivel.toFixed(1)} ${(volta - visivel).toFixed(1)}`} strokeDashoffset={(-(antes + 2)).toFixed(1)} />;
  });
  return (
    <div className="anel" role="img" aria-label={rotulo}>
      <svg viewBox={`0 0 ${tamanho} ${tamanho}`} aria-hidden="true">
        <g transform={`rotate(-90 ${c} ${c})`}>
          <circle cx={c} cy={c} r={raio} fill="none" className="arco trilha" strokeWidth={espessura} />
          {arcos}
        </g>
      </svg>
      <div className="anel-dentro" aria-hidden="true">
        {children}
      </div>
    </div>
  );
}
