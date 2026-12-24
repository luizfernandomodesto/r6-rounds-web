import { useState } from 'react';
import { Trilho } from '../../componentes/Barras';
import { Dobra } from '../../componentes/Dobra';
import { IconeAlvo } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { Seg } from '../../componentes/Seg';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { type ContasDoInicio, type Lado, MINIMO_DE_ROUNDS_DO_MAPA, ordenarDuelos } from './contas';

/** O bloco "Opens" da planilha: OPK e OPD por mapa, no geral, no ataque ou na defesa. Um toque abaixo. */
export function Aberturas({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const [lado, setLado] = useState<Lado>('geral');
  const linhas = ordenarDuelos(contas.painel.mapas.map((m) => ({ mapa: m.mapa, ...m.duelos[lado] })));
  const opk = linhas.reduce((s, m) => s + m.opk, 0);
  const opd = linhas.reduce((s, m) => s + m.opd, 0);
  return (
    <Dobra titulo={t(I.duelosPorMapa)} classe="g-duelos-mapa" icone={<IconeAlvo />} resumo={t(I.duelosDoTime, { opk: contas.duelos.w, opd: contas.duelos.n - contas.duelos.w })}>
      <Seg
        rotulo={t(I.ladoDosDuelos)}
        valor={lado}
        aoMudar={setLado}
        opcoes={[
          { valor: 'geral', nome: t(I.geral) },
          { valor: 'atk', nome: t(I.ataque) },
          { valor: 'def', nome: t(I.defesa) },
        ]}
      />
      {linhas.length === 0 ? (
        <p className="sem-grafico">{t(I.semDuelos)}</p>
      ) : (
        <ul className="ab-lista">
          {linhas.map((m) => {
            const valor = m.opk / (m.opk + m.opd);
            const cor = m.poucos ? 'fraco' : valor >= 0.5 ? 'bom' : 'ruim';
            return (
              <li key={m.mapa}>
                <Miniatura mapa={m.mapa} tamanho="mini" />
                <span className="ab-nome">
                  <strong>{m.mapa}</strong>
                  <span>{t(I.duelosDoTime, { opk: m.opk, opd: m.opd })}</span>
                  {m.poucos && <em>{t(I.abaixoDoMinimoDeDuelos, { n: MINIMO_DE_ROUNDS_DO_MAPA })}</em>}
                </span>
                <Trilho valor={valor} {...(cor === 'fraco' ? {} : { cor })} />
                <b className={cor}>{porCento(valor, 0, lingua)}</b>
              </li>
            );
          })}
        </ul>
      )}
      {linhas.length > 0 && (
        <p className="nota ab-total">
          {t(I.total)}: {t(I.duelosDoTime, { opk, opd })}
        </p>
      )}
    </Dobra>
  );
}
