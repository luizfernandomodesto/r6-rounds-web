import { Trilho } from '../../componentes/Barras';
import { Par } from '../../componentes/Par';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import type { PorDuelo as ContasPorDuelo, Taxa, TaxaPorLado } from '../inicio/contas';
import { Grande } from '../inicio/Grande';

const TEXTO = { opk: { nome: T.winrateComOpk, quer: I.opkQuer }, opd: { nome: T.winrateComOpd, quer: I.opdQuer } } as const;

const Ganhos = ({ taxa }: { taxa: Taxa }) => <Par ganhos={taxa.w} perdidos={taxa.n - taxa.w} />;

function Bloco({ duelo, taxas }: { duelo: keyof typeof TEXTO; taxas: TaxaPorLado }) {
  const t = useT();
  const { lingua } = useLingua();
  const { geral } = taxas;
  return (
    <article className={`cartao du-bloco ${duelo}`}>
      <div className="du-dentro">
        <div className="du-topo">
          <h2>
            {t(TEXTO[duelo].nome)}
            <small>{t(TEXTO[duelo].quer)}</small>
          </h2>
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
      </div>
    </article>
  );
}

/** Quantos rounds o time ganha quando faz a primeira kill (OPK) e quando sofre a primeira morte (OPD). Por mapa, é na lista de mapas. */
export const PorDuelo = ({ porDuelo }: { porDuelo: ContasPorDuelo }) => (
  <div className="g-duelos">
    <Bloco duelo="opk" taxas={porDuelo.opk} />
    <Bloco duelo="opd" taxas={porDuelo.opd} />
  </div>
);
