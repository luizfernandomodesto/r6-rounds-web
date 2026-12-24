import type { ReactNode } from 'react';
import { Anel } from '../../componentes/Anel';
import { Trilho } from '../../componentes/Barras';
import { classes } from '../../componentes/classes';
import { IconeAtaque, IconeDefesa } from '../../componentes/Icones';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import type { ContasDoInicio, Taxa } from './contas';
import { Grande } from './Grande';

/** "Overall Map Winrate" da planilha: o anel com vitórias, empates e derrotas. */
export function Total({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const { vitorias, empates, derrotas, total, winrate } = contas.totais;
  return (
    <section className="principal g-total" aria-label={t(I.winrate)}>
      <header>
        <h2>{t(I.winrate)}</h2>
        <span>{total === 1 ? t(I.umScrim) : t(I.scrims, { n: total })}</span>
      </header>
      <Anel
        partes={[
          { v: vitorias, cor: 'w' },
          { v: empates, cor: 'd' },
          { v: derrotas, cor: 'l' },
        ]}
        rotulo={`${porCento(winrate, 0, lingua)} ${t(I.winrate)}: ${t(I.ved, { w: vitorias, d: empates, l: derrotas })}`}
      >
        <b>
          <Grande valor={winrate} />
        </b>
      </Anel>
      <ul className="wdl">
        {(
          [
            ['w', vitorias, t(I.vitorias)],
            ['d', empates, t(I.empates)],
            ['l', derrotas, t(I.derrotas)],
          ] as const
        ).map(([cor, n, nome]) => (
          <li key={cor} className={cor}>
            <b>{n}</b>
            <span>{nome}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Lado({ cor, titulo, icone, taxa }: { cor: 'atk' | 'def'; titulo: string; icone: ReactNode; taxa: Taxa }) {
  const t = useT();
  return (
    <article className={classes('cartao', 'kpi', cor)}>
      <header>
        <h2>{titulo}</h2>
        <span className="icq" aria-hidden="true">
          {icone}
        </span>
      </header>
      <b className="num">
        <Grande valor={taxa.valor} />
      </b>
      <Trilho valor={taxa.valor} />
      <p>{t(I.deRounds, { w: taxa.w, n: taxa.n })}</p>
    </article>
  );
}

/** "Overall ATK & DEF Winrate" da planilha: os rounds ganhos em cada lado. */
export function Lados({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  return (
    <div className="g-lados">
      <Lado cor="atk" titulo={t(I.winrateAtaque)} icone={<IconeAtaque />} taxa={contas.atk} />
      <Lado cor="def" titulo={t(I.winrateDefesa)} icone={<IconeDefesa />} taxa={contas.def} />
    </div>
  );
}
