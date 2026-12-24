import { classes } from './classes';

/** Barra fina de 0 a 100%. */
export const Trilho = ({ valor, cor }: { valor: number; cor?: 'bom' | 'ruim' | 'atk' | 'def' | undefined }) => (
  <span className={classes('trilho', cor)} aria-hidden="true">
    <i style={{ width: `${(Math.max(0, Math.min(1, valor)) * 100).toFixed(1)}%` }} />
  </span>
);

/** Vitórias, empates e derrotas numa barra só. */
export const BarraWDL = ({ w, d, l }: { w: number; d: number; l: number }) => (
  <span className="wdl-barra" aria-hidden="true">
    {(
      [
        ['w', w],
        ['d', d],
        ['l', l],
      ] as const
    )
      .filter(([, n]) => n > 0)
      .map(([cor, n]) => (
        <i key={cor} className={cor} style={{ flex: n }} />
      ))}
  </span>
);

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
