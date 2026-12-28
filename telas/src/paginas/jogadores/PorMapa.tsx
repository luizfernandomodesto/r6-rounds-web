import { Trilho } from '../../componentes/Barras';
import { Dobra } from '../../componentes/Dobra';
import { IconeLocal } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { classes } from '../../componentes/classes';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { numero } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { jogadores as T } from '../../textos/jogadores';
import type { MapaDoJogador } from './contas';

/**
 * O Rating dele em cada mapa, todos à vista; a marca é o do time (a média dos jogadores) no mesmo mapa. Tocar leva à tela do mapa.
 * Com mapas marcados no filtro, os outros continuam no lugar deles, apagados, como na lista de Maps.
 */
export function PorMapa({ mapas, marcados }: { mapas: readonly MapaDoJogador[]; marcados: readonly string[] }) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const nomes = marcados.map((m) => m.toLowerCase());
  const marcado = (m: MapaDoJogador) => nomes.includes(m.mapa.toLowerCase());
  const fora = (m: MapaDoJogador) => nomes.length > 0 && !marcado(m);
  const max = Math.max(0.01, ...mapas.map((m) => Math.max(m.rating, m.ratingDoTime))) * 1.04;
  const primeiro = mapas.find((m) => !fora(m));
  return (
    <Dobra
      classe="g-pormapa"
      titulo={t(T.porMapa)}
      icone={<IconeLocal />}
      resumo={primeiro ? t(T.melhorE, { mapa: primeiro.mapa, v: numero(primeiro.rating, 2, lingua) }) : t(T.semRounds)}
    >
      {mapas.length === 0 ? (
        <p className="sem-grafico">{t(T.semRounds)}</p>
      ) : (
        <>
          <ol className="por-mapa">
            {mapas.map((m) => {
              const acima = m.rating >= m.ratingDoTime;
              return (
                <li key={m.mapa} className={classes(fora(m) && 'apagado')}>
                  <Link para={enderecoCom(CAMINHOS.mapas, busca, { mapa: m.mapa })} aria-current={marcado(m) || undefined}>
                    <Miniatura mapa={m.mapa} />
                    <strong className="pm-nome">{m.mapa}</strong>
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
        </>
      )}
    </Dobra>
  );
}
