import { Fragment, useState } from 'react';
import { bombCurto } from '../../../../shared/painel/src/index.ts';
import { Dobra } from '../../componentes/Dobra';
import { IconeSeta, IconeStrats } from '../../componentes/Icones';
import { TabelaDeNumeros } from '../../componentes/TabelaDeNumeros';
import { WinrateDaStrat } from '../../componentes/WinrateDaStrat';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { useVeAvisos } from '../../nucleo/sessao';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import type { ContasDoMapa } from './contas';

const ANTES = 7;

/** As strats mais feitas do mapa; tocar numa mostra os números dos jogadores nela. A lista toda fica na aba Strats. */
export function Strats({ contas, mapa }: { contas: ContasDoMapa; mapa: string }) {
  const t = useT();
  const { busca } = useEndereco();
  const [aberta, setAberta] = useState('');
  const { strats, semStrat } = contas;
  const veAvisos = useVeAvisos();
  const veJogadores = useVisao().ve('mapas.stratsJogadores');
  return (
    <Dobra classe="g-strats" titulo={t(T.strats)} resumo={t(T.nStrats, { n: strats.length })} icone={<IconeStrats />}>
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
            {strats.slice(0, ANTES).map(({ lado, linha }) => {
              const chave = `${lado}|${linha.bomb}|${linha.strat}`;
              const ligada = veJogadores && aberta === chave;
              const nome = (
                <>
                  {linha.strat}
                  <small>{bombCurto(linha.bomb)}</small>
                </>
              );
              return (
                <Fragment key={chave}>
                  <tr>
                    <th scope="row">
                      {veJogadores ? (
                        <button type="button" className="link-linha" aria-expanded={ligada} onClick={() => setAberta(ligada ? '' : chave)}>
                          {nome}
                        </button>
                      ) : (
                        <span className="link-linha linha-item">{nome}</span>
                      )}
                    </th>
                    <td>
                      <span className={`lado-tag ${lado}`}>{t(lado === 'atk' ? I.atq : I.def)}</span>
                    </td>
                    <td className="n">{linha.vezes}</td>
                    <td className="p">
                      <WinrateDaStrat s={linha} />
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
      {strats.length > 0 && (
        <Link some className="link abre-strats" para={enderecoCom(CAMINHOS.strats, busca, { mapa })}>
          {t(T.todasAsStrats, { n: strats.length })}
          <IconeSeta />
        </Link>
      )}
      {veAvisos && semStrat > 0 && <p className="nota">{t(T.semNomeDeStrat, { n: semStrat })}</p>}
    </Dobra>
  );
}
