import { useId } from 'react';
import { classes } from './classes';
import { curva, type Ponto, xDe } from './curva';

export type CorDoNumero = 'mapas' | 'atk' | 'def' | 'duelo' | 'perda';

/** A linhazinha de tendência, com preenchimento leve e o ponto do último valor. */
export function Faisca({ valores, cor, rotulo }: { valores: readonly number[]; cor?: CorDoNumero; rotulo: string }) {
  const id = `fa${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  if (valores.length < 2) return null;
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const amplitude = max - min || 1;
  const pontos: Ponto[] = valores.map((v, i) => [xDe(i, valores.length), 90 - ((v - min) / amplitude) * 76]);
  const linha = curva(pontos);
  const [ux, uy] = pontos[pontos.length - 1]!;
  return (
    <span className={classes('faisca', cor)} role="img" aria-label={rotulo}>
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="g0" />
            <stop offset="1" className="g1" />
          </linearGradient>
        </defs>
        <path className="area" d={`${linha}L1000,100L0,100Z`} fill={`url(#${id})`} />
        <path className="linha" d={linha} />
      </svg>
      <i style={{ left: `${ux / 10}%`, top: `${uy}%` }} />
    </span>
  );
}
