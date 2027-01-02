/** A aba dos times: sem nenhum aberto, todos eles em quadros, pela liga; com um, a tela dele. */
import { useMemo, useState } from 'react';
import type { Stats } from '../../../../shared/stats.ts';
import { IconeBusca } from '../../componentes/Icones';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link } from '../../nucleo/rota';
import { statsPage as T } from '../../textos/statsPage';
import { ligaDaEquipe, numerosDaEquipe } from './contas';
import { LogoDaFonte } from './Imagens';
import type { Escolhas } from './useEscolhas';

/** Busca sem acento nem maiúscula. */
const simples = (s: string): string => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

export function Equipes({ stats, escolhas }: { stats: Stats; escolhas: Escolhas }) {
  const t = useT();
  const { lingua } = useLingua();
  const [busca, setBusca] = useState('');
  const { recorte, eventos, para } = escolhas;
  // a liga é a do ano todo: com um torneio no filtro, os times continuam separados pela liga deles
  const times = useMemo(
    () => Object.entries(stats.times).map(([nome, { logo }]) => ({ nome, logo, liga: ligaDaEquipe(stats, nome, eventos), ...numerosDaEquipe(stats, nome, recorte) })),
    [stats, eventos, recorte],
  );
  const procurado = simples(busca.trim());
  const achados = times.filter((x) => x.geral.n > 0 && simples(x.nome).includes(procurado)).sort((a, b) => a.nome.localeCompare(b.nome));
  const ligas = [...new Set(achados.map((x) => x.liga))].sort((a, b) => Number(a === '') - Number(b === '') || a.localeCompare(b));
  return (
    <div className="st-equipes">
      <div className="st-busca">
        <h2>{t(T.escolherTime)}</h2>
        <span className="entrada adv-busca">
          <IconeBusca />
          <input type="search" placeholder={t(T.buscarTime)} aria-label={t(T.buscarTime)} value={busca} onChange={(e) => setBusca(e.target.value)} />
        </span>
      </div>
      {achados.length === 0 && <p className="sem-grafico">{t(procurado ? T.nenhumTime : T.nenhumNoFiltro)}</p>}
      {ligas.map((liga) => (
        <section key={liga} className="st-liga" aria-label={liga || t(T.outrosTimes)}>
          <h3>{liga || t(T.outrosTimes)}</h3>
          <ul>
            {achados.filter((x) => x.liga === liga).map((x) => (
              <li key={x.nome}>
                <Link className="cartao st-equipe" para={para({ time: x.nome })}>
                  <LogoDaFonte src={x.logo} nome={x.nome} />
                  <span className="st-nome">
                    <strong>{x.nome}</strong>
                    <small>{t(T.vd, { w: x.ganhos, l: x.perdidos })}</small>
                  </span>
                  <b className="st-pct">{porCento(x.geral.valor, 0, lingua)}</b>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
