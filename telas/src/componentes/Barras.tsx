import type { SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLingua, useT } from '../nucleo/lingua';
import { inicio as I } from '../textos/inicio';
import { classes } from './classes';
import { Dica, useDica } from './Dica';
import { textoDaParte } from './partes';

/** Barra fina de 0 a 100%. */
export const Trilho = ({ valor, cor }: { valor: number; cor?: 'bom' | 'ruim' | 'atk' | 'def' | undefined }) => (
  <span className={classes('trilho', cor)} aria-hidden="true">
    <i style={{ width: `${(Math.max(0, Math.min(1, valor)) * 100).toFixed(1)}%` }} />
  </span>
);

export interface ParteDaBarra {
  /** A classe que dá a cor. */
  cor: string;
  nome: string;
  v: number;
}

/** Uma barra dividida em cores: o mouse (ou o dedo) numa cor mostra o nome e a porcentagem dela. */
export function BarraDividida({ partes, classe, casas = 0 }: { partes: readonly ParteDaBarra[]; classe: string; casas?: number }) {
  const { lingua } = useLingua();
  const { dica, abrir, fechar } = useDica();
  const total = partes.reduce((s, p) => s + p.v, 0);
  return (
    <span className={classes('dividida', classe)} aria-hidden="true">
      {partes
        .filter((p) => p.v > 0)
        .map((p) => {
          const mostrar = (e: SyntheticEvent<HTMLElement>) => abrir(e.currentTarget, textoDaParte(p.nome, p.v / total, casas, lingua));
          return (
            <span key={p.cor} className="parte" style={{ flex: p.v }} onPointerEnter={mostrar} onPointerLeave={fechar} onClick={mostrar}>
              <i className={p.cor} />
            </span>
          );
        })}
      {createPortal(<Dica dica={dica} />, document.body)}
    </span>
  );
}

/** Vitórias, empates e derrotas numa barra só. `casas`: as mesmas do winrate escrito ao lado. */
export function BarraWDL({ w, d, l, casas }: { w: number; d: number; l: number; casas?: number }) {
  const t = useT();
  return (
    <BarraDividida
      classe="wdl-barra"
      casas={casas ?? 0}
      partes={[
        { cor: 'w', nome: t(I.vitoria), v: w },
        { cor: 'd', nome: t(I.empate), v: d },
        { cor: 'l', nome: t(I.derrota), v: l },
      ]}
    />
  );
}

/** Diferença para a média do time: seta, valor e cor. `texto` recebe a diferença sem sinal. */
export function Diferenca({ valor, media, texto, menorQue = 0.005 }: { valor: number; media: number; texto: (quanto: number) => string; menorQue?: number }) {
  if (Math.abs(valor - media) < menorQue) return <span className="dif igual">=</span>;
  const acima = valor > media;
  return (
    <span className={classes('dif', acima ? 'bom' : 'ruim')}>
      <span aria-hidden="true">{acima ? '\u25b2' : '\u25bc'}</span>
      <span className="so-leitor">{acima ? '+' : '-'}</span> {texto(Math.abs(valor - media))}
    </span>
  );
}
