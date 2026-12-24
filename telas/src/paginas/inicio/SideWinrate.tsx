import type { ReactNode } from 'react';
import { Trilho } from '../../componentes/Barras';
import { classes } from '../../componentes/classes';
import { IconeAtaque, IconeDefesa } from '../../componentes/Icones';
import { Par } from '../../componentes/Par';
import { Tabela } from '../../componentes/Tabela';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { tabelas as T } from '../../textos/tabelas';
import { chaveDaLinha, coluna, DE_A_A_Z, linhasDasTabelas, useColunaDoMapa } from './colunas';
import type { ContasDoInicio, Taxa } from './contas';
import { Grande } from './Grande';

function Lado({ cor, titulo, icone, taxa }: { cor: 'atk' | 'def'; titulo: string; icone: ReactNode; taxa: Taxa }) {
  const t = useT();
  return (
    <div className={classes('kpi', cor)}>
      <h3>
        {icone}
        {titulo}
      </h3>
      <b className="num">
        <Grande valor={taxa.valor} />
      </b>
      <p>{t(I.deRounds, { w: taxa.w, n: taxa.n })}</p>
    </div>
  );
}

/** "Overall ATK & DEF Winrate" e "Side Winrate" da planilha: os rounds ganhos em cada lado, no total e por mapa. */
export function SideWinrate({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const mapa = useColunaDoMapa();
  const { atk, def } = contas;
  const pct = (v: number) => porCento(v, 1, lingua);
  const comBarra = (v: number, cor: 'atk' | 'def') => (
    <span className="celula-barra">
      <Trilho valor={v} cor={cor} />
      <b>{pct(v)}</b>
    </span>
  );
  return (
    <section className="cartao topo-home g-lados" id="side-winrate" aria-label={t(T.sideWinrate)}>
      <div className="cab">
        <h2>{t(T.sideWinrate)}</h2>
      </div>
      <div className="g-lados-total">
        <Lado cor="atk" titulo={t(T.ataque)} icone={<IconeAtaque />} taxa={atk} />
        <Lado cor="def" titulo={t(T.defesa)} icone={<IconeDefesa />} taxa={def} />
      </div>
      <Tabela
        rotulo={t(T.sideWinrate)}
        linhas={linhasDasTabelas(contas)}
        chave={chaveDaLinha}
        inicial={DE_A_A_Z}
        colunas={[
          mapa,
          coluna('atk', t(T.ataque), (m) => m.atk.w, (m) => <Par ganhos={m.atk.w} perdidos={m.atk.l} />, <Par ganhos={atk.w} perdidos={atk.n - atk.w} />, 'c-atk'),
          coluna('atkp', '%', (m) => m.atk.winPct, (m) => comBarra(m.atk.winPct, 'atk'), pct(atk.valor), 'p c-atk'),
          coluna('def', t(T.defesa), (m) => m.def.w, (m) => <Par ganhos={m.def.w} perdidos={m.def.l} />, <Par ganhos={def.w} perdidos={def.n - def.w} />, 'c-def'),
          coluna('defp', '%', (m) => m.def.winPct, (m) => comBarra(m.def.winPct, 'def'), pct(def.valor), 'p c-def'),
        ]}
      />
    </section>
  );
}
