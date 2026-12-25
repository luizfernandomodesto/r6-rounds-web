import { type ReactNode, useState } from 'react';
import { porCento } from '../nucleo/formatos';
import { useLingua } from '../nucleo/lingua';
import { classes } from './classes';
import { fatias } from './fatias';

export interface ParteDaPizza {
  id: string;
  nome: string;
  v: number;
  /** A cor da fatia e do quadradinho da legenda: "bom", "ruim" ou uma "jog-..." (jogadores.ts). */
  cor: string;
  /** Na legenda, no lugar do nome escrito (a foto e o link do jogador). */
  legenda?: ReactNode;
}

const RAIO = 100;

/**
 * Gráfico de pizza: a porcentagem em cada fatia e, ao lado, de quem ela é e quantos são. As fatias ficam sempre na ordem
 * recebida (não na do tamanho), para duas pizzas das mesmas pessoas se compararem de olho. O mouse (ou o dedo, ou o Tab)
 * numa fatia ou numa linha da legenda destaca as duas.
 */
export function Pizza({ partes, rotulo }: { partes: readonly ParteDaPizza[]; rotulo: string }) {
  const { lingua } = useLingua();
  const [ativa, setAtiva] = useState<string | null>(null);
  const total = partes.reduce((s, p) => s + p.v, 0);
  const pct = (p: ParteDaPizza) => porCento(p.v / total, 0, lingua);
  const desenho = fatias(partes.map((p) => p.v), RAIO);
  const mouse = (id: string) => ({ onPointerEnter: () => setAtiva(id), onPointerLeave: () => setAtiva(null) });
  const estado = (id: string) => ativa !== null && (ativa === id ? 'ativa' : 'apagada');
  return (
    <div className="pizza">
      <svg className={classes('pizza-disco', desenho.some((f) => f?.fora) && 'com-fora')} viewBox={`${-RAIO} ${-RAIO} ${RAIO * 2} ${RAIO * 2}`} role="img" aria-label={`${rotulo}: ${partes.map((p) => `${p.nome} ${pct(p)}`).join(', ')}`}>
        {partes.map((p, i) => {
          const f = desenho[i];
          return (
            f && (
              <g key={p.id} className={classes('fatia', p.cor, estado(p.id))} {...mouse(p.id)}>
                {f.caminho === null ? <circle r={RAIO} /> : <path d={f.caminho} />}
                <text className={classes(f.fora && 'fora')} x={f.x} y={f.y} dy=".35em" textAnchor={f.ancora}>
                  {pct(p)}
                </text>
              </g>
            )
          );
        })}
      </svg>
      <ul className="pizza-leg">
        {partes.map((p) => (
          <li key={p.id} className={classes(p.cor, estado(p.id))} {...mouse(p.id)} onFocus={() => setAtiva(p.id)} onBlur={() => setAtiva(null)}>
            {p.legenda ?? <span>{p.nome}</span>}
            <b>{p.v}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
