import { AvatarDoJogador } from '../../componentes/Avatar';
import { Diferenca } from '../../componentes/Barras';
import { Dobra } from '../../componentes/Dobra';
import { IconeJogadores } from '../../componentes/Icones';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { usePool } from '../../nucleo/usePool';
import { conversao as C } from '../../textos/conversao';
import { inicio as I } from '../../textos/inicio';
import { type ContasDoInicio, MINIMO_DE_ROUNDS_DO_JOGADOR, temAmostraDeJogadores } from '../inicio/contas';

/** Jogadores por K/D, com a diferença para o time. Só com o mínimo de rounds com kills. */
export function Jogadores({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const { jogadores, kdDoTime, roundsComKills } = contas;
  const { busca } = useEndereco();
  const { escolhidos } = usePool();
  const vale = temAmostraDeJogadores(roundsComKills) && jogadores.length > 0;
  const primeiro = jogadores[0];
  const resumo = vale && primeiro ? t(I.melhor, { nome: primeiro.nome, kd: numero(primeiro.kd, 2, lingua) }) : t(I.semKills);
  return (
    <Dobra titulo={t(I.jogadores)} classe="g-jog-home" icone={<IconeJogadores />} resumo={resumo}>
      {vale ? (
        <>
          <ol className="mini-jog">
            {jogadores.map((j) => (
              <li key={j.indice}>
                <Link para={enderecoCom(CAMINHOS.jogadores, busca, { jogador: j.nome, mapa: escolhidos.join(',') })}>
                  <AvatarDoJogador nome={j.nome} indice={j.indice} />
                  <span className="mj-nome">
                    <strong>{j.nome}</strong>
                    <span>{j.duelos.n > 0 ? t(C.deOpkCom, { pct: porCento(j.duelos.valor, 0, lingua), n: j.duelos.n }) : t(I.semDuelosDoJogador)}</span>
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
      ) : (
        <p className="sem-grafico">{roundsComKills > 0 ? t(I.poucosComKills, { n: MINIMO_DE_ROUNDS_DO_JOGADOR }) : t(I.semKills)}</p>
      )}
    </Dobra>
  );
}
