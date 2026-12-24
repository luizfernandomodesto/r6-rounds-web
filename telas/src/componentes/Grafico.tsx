import { useId } from 'react';
import { classes } from './classes';
import { curva, type Ponto, xDe } from './curva';
import { Dica, useDica } from './Dica';

export interface Serie {
  cor: 'atk' | 'def';
  nome: string;
  /** null = semana sem rounds desse lado (a linha pula). */
  valores: readonly (number | null)[];
  dicas: readonly string[];
}

interface Props {
  series: readonly Serie[];
  xs: readonly string[];
  rotulo: string;
  /** Marcas do eixo y, de 0 a 1. */
  marcas?: readonly number[];
  formatarY: (v: number) => string;
  classe?: string;
}

/** Linhas com área, de 0 a 100%. O desenho estica com a tela; os pontos e os rótulos são HTML. */
export function Grafico({ series, xs, rotulo, marcas = [0, 0.25, 0.5, 0.75, 1], formatarY, classe }: Props) {
  const base = `gr${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { dica, abrir, fechar } = useDica();
  const n = xs.length;
  const y = (v: number) => 1000 - v * 1000;
  const px = (i: number) => xDe(i, n);
  // mostra no máximo 8 datas no eixo, sempre com a última
  const cada = Math.max(1, Math.ceil(n / 8));
  return (
    <figure className={classes('graf', classe)} aria-label={rotulo}>
      <div className="graf-y" aria-hidden="true">
        {marcas.map((t) => (
          <span key={t} style={{ top: `${y(t) / 10}%` }}>
            {formatarY(t)}
          </span>
        ))}
      </div>
      <div className="graf-area">
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
          {marcas.map((t) => (
            <line key={t} className="grade" x1="0" x2="1000" y1={y(t)} y2={y(t)} />
          ))}
          {series.map((s) => {
            const pontos: Ponto[] = s.valores.flatMap((v, i): Ponto[] => (v === null ? [] : [[px(i), y(v)]]));
            const linha = curva(pontos);
            const id = `${base}-${s.cor}`;
            return (
              <g key={s.cor} className={`serie ${s.cor}`}>
                <defs>
                  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" className="g0" />
                    <stop offset="1" className="g1" />
                  </linearGradient>
                </defs>
                {linha && <path className="area" d={`${linha}L${pontos[pontos.length - 1]![0]},1000L${pontos[0]![0]},1000Z`} fill={`url(#${id})`} />}
                {linha && <path className="linha" d={linha} />}
              </g>
            );
          })}
        </svg>
        {series.map((s) =>
          s.valores.map((v, i) =>
            v === null ? null : (
              <span
                key={`${s.cor}-${i}`}
                className={`ponto ${s.cor}`}
                style={{ left: `${px(i) / 10}%`, top: `${y(v) / 10}%` }}
                tabIndex={0}
                role="img"
                aria-label={s.dicas[i]}
                onPointerEnter={(e) => abrir(e.currentTarget, s.dicas[i] ?? '')}
                onPointerLeave={fechar}
                onFocus={(e) => abrir(e.currentTarget, s.dicas[i] ?? '')}
                onBlur={fechar}
                onClick={(e) => abrir(e.currentTarget, s.dicas[i] ?? '')}
              />
            ),
          ),
        )}
      </div>
      <div className="graf-x" aria-hidden="true">
        {xs.map((t, i) =>
          (n - 1 - i) % cada === 0 ? (
            <span key={`${t}-${i}`} style={{ left: `${px(i) / 10}%` }}>
              {t}
            </span>
          ) : null,
        )}
      </div>
      <Dica dica={dica} />
    </figure>
  );
}
