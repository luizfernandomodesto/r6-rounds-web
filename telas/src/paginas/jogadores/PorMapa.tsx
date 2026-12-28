import { useState } from 'react';
import { Trilho } from '../../componentes/Barras';
import { Botao } from '../../componentes/Botao';
import { Dobra } from '../../componentes/Dobra';
import { IconeLocal } from '../../componentes/Icones';
import { Kd } from '../../componentes/Kd';
import { Miniatura } from '../../componentes/Miniatura';
import { classes } from '../../componentes/classes';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { numero } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { jogadores as T } from '../../textos/jogadores';
import type { ContasDoJogador } from './contas';

const ANTES = 4;

/** Rating em cada mapa; a marca é o do time (a média dos jogadores) no mesmo mapa. Tocar leva à tela do mapa. */
export function PorMapa({ contas }: { contas: ContasDoJogador }) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const [tudo, setTudo] = useState(false);
  const lista = contas.mapas;
  const max = Math.max(0.01, ...lista.map((m) => Math.max(m.rating, m.ratingDoTime))) * 1.04;
  const primeiro = lista[0];
  return (
    <Dobra
      classe="g-pormapa"
      titulo={t(T.porMapa)}
      icone={<IconeLocal />}
      resumo={primeiro ? t(T.melhorE, { mapa: primeiro.mapa, v: numero(primeiro.rating, 2, lingua) }) : t(T.semRounds)}
    >
      {lista.length === 0 ? (
        <p className="sem-grafico">{t(T.semRounds)}</p>
      ) : (
        <>
          <ol className="por-mapa">
            {lista.slice(0, tudo ? undefined : ANTES).map((m) => {
              const acima = m.rating >= m.ratingDoTime;
              return (
                <li key={m.mapa}>
                  <Link para={enderecoCom(CAMINHOS.mapas, busca, { mapa: m.mapa })}>
                    <Miniatura mapa={m.mapa} />
                    <span className="pm-nome">
                      <strong>{m.mapa}</strong>
                      <span>
                        {t(T.kd)} <Kd kills={m.kills} mortes={m.mortes} />
                      </span>
                    </span>
                    <b className={classes('pm-valor', acima ? 'bom' : 'ruim')}>{numero(m.rating, 2, lingua)}</b>
                    <span className="pm-barra">
                      <Trilho valor={m.rating / max} cor={acima ? 'bom' : 'ruim'} />
                      <u style={{ left: `${((m.ratingDoTime / max) * 100).toFixed(1)}%` }} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <p className="nota">
            <span className="risco-leg">{t(T.mediaDoTime)}</span>
          </p>
          {lista.length > ANTES && (
            <Botao className="suave abre-tudo" aria-expanded={tudo} onClick={() => setTudo((a) => !a)}>
              {tudo ? t(T.menosMapas) : t(T.todosOsMapas, { n: lista.length })}
            </Botao>
          )}
        </>
      )}
    </Dobra>
  );
}
