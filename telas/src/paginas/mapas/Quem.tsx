import { AvatarDoJogador } from '../../componentes/Avatar';
import { Diferenca } from '../../componentes/Barras';
import { classes } from '../../componentes/classes';
import { IconeSeta } from '../../componentes/Icones';
import { CAMINHOS, TODOS_OS_JOGADORES } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { numero } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { MINIMO_DE_ROUNDS_DO_JOGADOR, temAmostraDeJogadores } from '../inicio/contas';
import type { ContasDosMapas } from './contas';

/** Quem vai melhor nos mapas da tela, pelo K/D, com a diferença para o K/D do time neles. */
export function Quem({ contas, mapa }: { contas: ContasDosMapas; mapa: string }) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const { jogadores, kdDoTime, roundsComKills } = contas;
  const { ve } = useVisao();
  return (
    <section className="cartao g-quem">
      <div className="cab">
        <h2>{t(I.jogadores)}</h2>
      </div>
      {jogadores.length === 0 || !temAmostraDeJogadores(roundsComKills) ? (
        <p className="sem-grafico">{t(T.menosDeRoundsComKills, { n: MINIMO_DE_ROUNDS_DO_JOGADOR })}</p>
      ) : (
        <>
          <ol className="mini-jog">
            {jogadores.map((j, k) => (
              <li key={j.nome} className={classes(k >= 3 && 'extra-cel')}>
                <Link para={enderecoCom(CAMINHOS.jogadores, busca, { jogador: j.nome, mapa })}>
                  <AvatarDoJogador nome={j.nome} indice={j.indice} />
                  <span className="mj-nome">
                    <strong>{j.nome}</strong>
                    <span>{t(T.killsEMortes, { k: j.kills, m: j.mortes })}</span>
                  </span>
                  <Diferenca valor={j.kd} media={kdDoTime} texto={(v) => numero(v, 2, lingua)} />
                  <span className="mj-kd">
                    <b>{numero(j.kd, 2, lingua)}</b>
                    <small>{t(I.kd)}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          <p className="media-time">
            <span>
              {t(I.mediaDoTime)}
              <small>{t(I.deRoundsComKills, { n: roundsComKills })}</small>
            </span>
            <b>{numero(kdDoTime, 2, lingua)}</b>
          </p>
        </>
      )}
      {ve('jogadores.todos') && (
        <Link className="link" para={enderecoCom(CAMINHOS.jogadores, busca, { jogador: TODOS_OS_JOGADORES, mapa })}>
          {t(T.todosOsJogadores)}
          <IconeSeta />
        </Link>
      )}
    </section>
  );
}
