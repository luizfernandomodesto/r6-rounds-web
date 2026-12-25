import { useId, useState } from 'react';
import { Trilho } from '../../componentes/Barras';
import { Botao } from '../../componentes/Botao';
import { Dobra } from '../../componentes/Dobra';
import { IconeAlvo } from '../../componentes/Icones';
import { Par } from '../../componentes/Par';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { inicio as I } from '../../textos/inicio';
import { tabelas as T } from '../../textos/tabelas';
import type { ContasDoInicio, Taxa, TaxaPorLado } from '../inicio/contas';
import { Grande } from '../inicio/Grande';

type Duelo = 'opk' | 'opd';
type MapaPorDuelo = ContasDoInicio['porDuelo']['mapas'][number];
const TEXTO = { opk: { nome: I.comOpk, quer: I.opkQuer }, opd: { nome: I.comOpd, quer: I.opdQuer } } as const;

const Ganhos = ({ taxa }: { taxa: Taxa }) => <Par ganhos={taxa.w} perdidos={taxa.n - taxa.w} />;

function Bloco({ duelo, taxas }: { duelo: Duelo; taxas: TaxaPorLado }) {
  const t = useT();
  const { lingua } = useLingua();
  const { geral } = taxas;
  return (
    <li className={duelo}>
      <div className="du-topo">
        <h3>
          {t(TEXTO[duelo].nome)}
          <small>{t(TEXTO[duelo].quer)}</small>
        </h3>
        <p>
          <b>{geral.n > 0 ? <Grande valor={geral.valor} /> : '-'}</b>
          {geral.n > 0 && <Ganhos taxa={geral} />}
        </p>
      </div>
      <ul>
        {(['atk', 'def'] as const).map((lado) => (
          <li key={lado} className={lado} title={taxas[lado].n > 0 ? t(I.deRounds, { w: taxas[lado].w, n: taxas[lado].n }) : undefined}>
            <span>{t(lado === 'atk' ? I.atq : I.def)}</span>
            <Trilho valor={taxas[lado].valor} cor={lado} />
            <b>{taxas[lado].n > 0 ? porCento(taxas[lado].valor, 0, lingua) : '-'}</b>
            <small>{taxas[lado].n > 0 && <Ganhos taxa={taxas[lado]} />}</small>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** Quantos rounds o time ganha quando faz a primeira kill (OPK) e quando sofre a primeira morte (OPD); com `comMapas`, por mapa a um toque. */
export function PorDuelo({ porDuelo, comMapas = false }: { porDuelo: ContasDoInicio['porDuelo']; comMapas?: boolean }) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const id = useId();
  const [porMapa, setPorMapa] = useState(false);
  const { opk, opd, mapas } = porDuelo;
  const pct = (x: Taxa) => (x.n > 0 ? porCento(x.valor, 0, lingua) : '-');
  const coluna = (duelo: Duelo): Coluna<MapaPorDuelo> => ({
    id: duelo,
    titulo: t(TEXTO[duelo].nome),
    // sem nenhum round assim, o mapa fica no fim da ordem do maior para o menor
    valor: (m) => (m[duelo].geral.n > 0 ? m[duelo].geral.valor : -1),
    celula: (m) => (
      <>
        <b>{pct(m[duelo].geral)}</b>
        {m[duelo].geral.n > 0 && <Ganhos taxa={m[duelo].geral} />}
      </>
    ),
  });
  return (
    <Dobra titulo={t(I.porDuelo)} classe="g-opkd" icone={<IconeAlvo />} resumo={mapas.length ? t(I.opkEOpd, { opk: pct(opk.geral), opd: pct(opd.geral) }) : t(I.semRoundsDeDuelo)}>
      {mapas.length === 0 ? (
        <p className="sem-grafico">{t(I.semRoundsDeDuelo)}</p>
      ) : (
        <>
          <ul className="du-blocos">
            <Bloco duelo="opk" taxas={opk} />
            <Bloco duelo="opd" taxas={opd} />
          </ul>
          {comMapas && (
            <>
              <div id={id} className="du-mapas" hidden={!porMapa}>
                {porMapa && (
                  <Tabela
                    rotulo={`${t(I.porDuelo)}, ${t(I.verPorMapa).toLowerCase()}`}
                    linhas={mapas}
                    chave={(m) => m.mapa}
                    inicial={{ id: 'mapa', sentido: 'ascending' }}
                    colunas={[
                      {
                        id: 'mapa',
                        titulo: t(T.mapa),
                        valor: (m) => m.mapa,
                        celula: (m) => (
                          <Link className="link-linha" para={enderecoCom(CAMINHOS.mapas, busca, { mapa: m.mapa })}>
                            {m.mapa}
                          </Link>
                        ),
                      },
                      coluna('opk'),
                      coluna('opd'),
                    ]}
                  />
                )}
              </div>
              <Botao className="du-abre" aria-expanded={porMapa} aria-controls={id} onClick={() => setPorMapa((v) => !v)}>
                {t(porMapa ? I.fecharPorMapa : I.verPorMapa)}
              </Botao>
            </>
          )}
        </>
      )}
    </Dobra>
  );
}
