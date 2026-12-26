import { type MouseEvent, type ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLingua, useT } from '../nucleo/lingua';
import { inicio as I } from '../textos/inicio';
import { classes } from './classes';
import { Dica, useDica } from './Dica';
import { parteNoPonto, textoDaParte } from './partes';

const NOMES = { w: I.vitoria, d: I.empate, l: I.derrota } as const;

/** Quantos pixels da tela, para dentro e para fora da cor, ainda valem como ela: no celular o anel é fino. */
const FOLGA = 8;

export interface ParteDoAnel {
  v: number;
  /** Cor do arco: w (verde), d (cinza) ou l (rosa). */
  cor: 'w' | 'd' | 'l';
}

/**
 * O anel da resposta principal. `rotulo` é lido por leitor de tela; `children` vai no meio. O mouse (ou o dedo) numa cor mostra a porcentagem
 * dela, e a cor fica em `data-cor`: a tela pode acender ao lado o que é dela.
 */
export function Anel({ partes, raio = 84, espessura = 16, rotulo, children }: { partes: readonly ParteDoAnel[]; raio?: number; espessura?: number; rotulo: string; children: ReactNode }) {
  const t = useT();
  const { lingua } = useLingua();
  const { dica, abrir, fechar } = useDica();
  const [ativa, setAtiva] = useState<ParteDoAnel['cor'] | null>(null);
  const [direita, setDireita] = useState<number>();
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
    return <circle key={p.cor} cx={c} cy={c} r={raio} fill="none" className={classes('arco', p.cor, dica && ativa !== p.cor && 'apagado')} strokeWidth={espessura} strokeDasharray={`${visivel.toFixed(1)} ${(volta - visivel).toFixed(1)}`} strokeDashoffset={(-(antes + 2)).toFixed(1)} />;
  });
  const texto = (p: ParteDoAnel) => textoDaParte(t(NOMES[p.cor]), p.v / total, 1, lingua);
  const largar = () => {
    setAtiva(null);
    fechar();
  };
  // o balão segue o mouse: o retângulo de um círculo é o do anel inteiro
  const mostrar = (e: MouseEvent<HTMLElement>) => {
    const { left, top, width, right } = e.currentTarget.getBoundingClientRect();
    const escala = tamanho / width;
    const parte = partes[parteNoPonto(partes.map((p) => p.v), (e.clientX - left) * escala - c, (e.clientY - top) * escala - c, raio, espessura / 2 + FOLGA * escala)];
    if (!parte) return largar();
    setAtiva(parte.cor);
    // sem passar do anel: ao lado dele está o número que a cor acende
    setDireita(right);
    abrir(new DOMRect(e.clientX, e.clientY), texto(parte));
  };
  return (
    <div className="anel" data-cor={(dica && ativa) ?? undefined} role="img" aria-label={[rotulo, ...comValor.map(texto)].join(", ")} onPointerMove={mostrar} onPointerLeave={largar} onClick={mostrar}>
      <svg viewBox={`0 0 ${tamanho} ${tamanho}`} aria-hidden="true">
        <g transform={`rotate(-90 ${c} ${c})`}>
          <circle cx={c} cy={c} r={raio} fill="none" className="arco trilha" strokeWidth={espessura} />
          {arcos}
        </g>
      </svg>
      <div className="anel-dentro" aria-hidden="true">
        {children}
      </div>
      {createPortal(<Dica dica={dica} ate={direita} />, document.body)}
    </div>
  );
}
