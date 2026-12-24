import { Dobra } from '../../componentes/Dobra';
import { IconeAlvo } from '../../componentes/Icones';
import { Par } from '../../componentes/Par';
import { Tabela } from '../../componentes/Tabela';
import { useT } from '../../nucleo/lingua';
import { tabelas as T } from '../../textos/tabelas';
import { chaveDaLinha, coluna, DE_A_A_Z, linhasDasTabelas, useColunaDoMapa } from './colunas';
import type { ContasDoInicio } from './contas';

const parte = (a: number, b: number): number => (a + b ? a / (a + b) : 0);

/** "Opens (OPK / OPD)" da planilha: os primeiros duelos por mapa. */
export function Opens({ contas, abrirCom }: { contas: ContasDoInicio; abrirCom?: unknown }) {
  const t = useT();
  const mapa = useColunaDoMapa();
  const { duelos } = contas;
  const linhas = linhasDasTabelas(contas);
  const deles = (d: { opk: number; opd: number }) => <Par ganhos={d.opk} perdidos={d.opd} />;
  const total = (lado: 'atk' | 'def') => deles({ opk: linhas.reduce((s, m) => s + m.duelos[lado].opk, 0), opd: linhas.reduce((s, m) => s + m.duelos[lado].opd, 0) });
  const geral = deles({ opk: duelos.w, opd: duelos.n - duelos.w });
  return (
    <Dobra titulo={t(T.opens)} classe="g-t-opens" id="opens" icone={<IconeAlvo />} resumo={geral} abrirCom={abrirCom}>
      <Tabela
        rotulo={t(T.opens)}
        linhas={linhas}
        chave={chaveDaLinha}
        inicial={DE_A_A_Z}
        colunas={[
          mapa,
          coluna('geral', t(T.geral), (m) => parte(m.duelos.geral.opk, m.duelos.geral.opd), (m) => <b>{deles(m.duelos.geral)}</b>, geral),
          coluna('atk', t(T.ataque), (m) => parte(m.duelos.atk.opk, m.duelos.atk.opd), (m) => deles(m.duelos.atk), total('atk'), 'c-atk'),
          coluna('def', t(T.defesa), (m) => parte(m.duelos.def.opk, m.duelos.def.opd), (m) => deles(m.duelos.def), total('def'), 'c-def'),
        ]}
      />
    </Dobra>
  );
}
