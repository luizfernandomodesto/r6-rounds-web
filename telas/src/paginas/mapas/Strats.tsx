import { Fragment, useState } from 'react';
import { bombCurto } from '../../../../shared/painel/src/index.ts';
import { Trilho } from '../../componentes/Barras';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { Dobra } from '../../componentes/Dobra';
import { IconeAlvo } from '../../componentes/Icones';
import { MINIMO_PARA_A_COR } from '../../componentes/Operadores';
import { TabelaDeNumeros } from '../../componentes/TabelaDeNumeros';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import type { ContasDoMapa } from './contas';

const ANTES = 7;

/** As strats do mapa, da mais feita para a menos; tocar numa mostra os números dos jogadores nela. */
export function Strats({ contas }: { contas: ContasDoMapa }) {
  const t = useT();
  const { lingua } = useLingua();
  const [tudo, setTudo] = useState(false);
  const [aberta, setAberta] = useState('');
  const { strats, semStrat } = contas;
  return (
    <Dobra classe="g-strats" titulo={t(T.strats)} resumo={t(T.nStrats, { n: strats.length })} icone={<IconeAlvo />}>
      {strats.length === 0 ? (
        <p className="sem-grafico">{t(T.semStrats)}</p>
      ) : (
        <table className="strats">
          <thead>
            <tr>
              <th scope="col">{t(T.strat)}</th>
              <th scope="col">{t(T.lado)}</th>
              <th scope="col" className="n">
                {t(T.vezes)}
              </th>
              <th scope="col" className="p">
                {t(T.winrate)}
              </th>
            </tr>
          </thead>
          <tbody>
            {strats.slice(0, tudo ? undefined : ANTES).map(({ lado, linha }) => {
              const chave = `${lado}|${linha.bomb}|${linha.strat}`;
              const cor = linha.vezes >= MINIMO_PARA_A_COR ? (linha.winPct >= 0.5 ? 'bom' : 'ruim') : undefined;
              const ligada = aberta === chave;
              return (
                <Fragment key={chave}>
                  <tr>
                    <th scope="row">
                      <button type="button" className="link-linha" aria-expanded={ligada} onClick={() => setAberta(ligada ? '' : chave)}>
                        {linha.strat}
                        <small>{bombCurto(linha.bomb)}</small>
                      </button>
                    </th>
                    <td>
                      <span className={`lado-tag ${lado}`}>{t(lado === 'atk' ? I.atq : I.def)}</span>
                    </td>
                    <td className="n">{linha.vezes}</td>
                    <td className="p">
                      <span className="celula-barra">
                        <Trilho valor={linha.winPct} cor={cor} />
                        <b className={classes(cor)}>{porCento(linha.winPct, 0, lingua)}</b>
                      </span>
                    </td>
                  </tr>
                  {ligada && (
                    <tr className="detalhe">
                      <td colSpan={4}>
                        <TabelaDeNumeros jogadores={linha.jogadores} geral={linha.geral} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}
      {strats.length > ANTES && (
        <Botao className="abre-tudo" aria-expanded={tudo} onClick={() => setTudo((a) => !a)}>
          {tudo ? t(T.menosStrats) : t(T.todasAsStrats, { n: strats.length })}
        </Botao>
      )}
      {semStrat > 0 && <p className="nota">{t(T.semNomeDeStrat, { n: semStrat })}</p>}
    </Dobra>
  );
}
