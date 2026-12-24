import { formatarDia, formatarRelogio } from '../../../../shared/painel/src/index.ts';
import { IconeCalendario, IconeLocal, IconePessoa, IconeRelogio } from '../../componentes/Icones';
import { classes } from '../../componentes/classes';
import { Operador } from '../../componentes/Operador';
import { Retrato } from '../../componentes/Retrato';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { jogadores as T } from '../../textos/jogadores';
import { type ContasDoJogador, parteDe } from './contas';

/** A diferença para a média do time em pontos percentuais ("+2% vs time"). */
function Pontos({ valor, media }: { valor: number; media: number }) {
  const t = useT();
  const n = Math.round(valor * 100) - Math.round(media * 100);
  if (!n) {
    return (
      <span className="dif igual">
        = <small>{t(T.contraOTime)}</small>
      </span>
    );
  }
  return (
    <span className={classes('dif', n > 0 ? 'bom' : 'ruim')}>
      <span aria-hidden="true">{n > 0 ? '\u25b2' : '\u25bc'}</span>
      <span className="so-leitor">{n > 0 ? '+' : '-'}</span> {`${Math.abs(n)}%`} <small>{t(T.contraOTime)}</small>
    </span>
  );
}

/** Quem é e o número principal: o K/D contra a média do time. */
export function HeroiDoJogador({ contas }: { contas: ContasDoJogador }) {
  const t = useT();
  const { lingua } = useLingua();
  const { p, nome, linha, perfil, kdDoTime, medias, relogioDoDuelo, roundsComKills, rounds } = contas;
  const dif = linha.kd - (kdDoTime ?? linha.kd);
  const duelos = linha.opk + linha.opd;
  const { operadorAtk, operadorDef } = perfil;
  const info = [
    perfil.ultimoDia !== null && { icone: <IconeCalendario />, titulo: t(T.ultimoTreino), valor: formatarDia(perfil.ultimoDia) },
    perfil.melhorMapa && { icone: <IconeLocal />, titulo: t(T.melhorMapa), valor: perfil.melhorMapa.mapa },
    relogioDoDuelo && { icone: <IconeRelogio />, titulo: t(T.relogioDoDuelo), valor: t(T.relogioDeRounds, { hora: formatarRelogio(relogioDoDuelo.media), n: relogioDoDuelo.rounds }) },
    (operadorAtk || operadorDef) && {
      icone: <IconePessoa />,
      titulo: t(T.operadores),
      valor: (
        <span className="jh-ops">
          {operadorAtk && <Operador operador={operadorAtk.operador} lado="atk" />}
          {operadorDef && <Operador operador={operadorDef.operador} lado="def" />}
        </span>
      ),
    },
  ].filter((x) => !!x);
  return (
    <section className="principal g-jhero">
      <div className="jh-quem">
        <Retrato nome={nome} indice={p} />
        <div className="jh-txt">
          <h2>{nome}</h2>
          <ul className="jh-info">
            {info.map((x) => (
              <li key={x.titulo}>
                <span className="jh-ic" aria-hidden="true">
                  {x.icone}
                </span>
                <span>
                  <small>{x.titulo}</small>
                  <b>{x.valor}</b>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {roundsComKills === 0 ? (
        <p className="sem-grafico">{t(T.semRounds)}</p>
      ) : (
        <div>
          <div className="jh-kd">
            <b className="num">{numero(linha.kd, 2, lingua)}</b>
            <span className="rot">{t(T.kd)}</span>
            {kdDoTime !== null && (
              <span className={classes('delta', Math.abs(dif) >= 0.005 && (dif > 0 ? 'bom' : 'ruim'))}>
                {Math.abs(dif) < 0.005 ? (
                  t(T.naMedia)
                ) : (
                  <>
                    <span aria-hidden="true">{dif > 0 ? '\u25b2' : '\u25bc'}</span>
                    {t(dif > 0 ? T.acimaDaMedia : T.abaixoDaMedia, { v: numero(Math.abs(dif), 2, lingua) })}
                  </>
                )}
              </span>
            )}
          </div>
          <dl className="jh-faixa">
            <div>
              <dt>{t(T.kills)}</dt>
              <dd>{linha.kills}</dd>
              <dd className="sub">{t(T.porRound, { v: numero(parteDe(linha.kills, rounds), 2, lingua) })}</dd>
            </div>
            <div>
              <dt>{t(T.mortes)}</dt>
              <dd>{linha.mortes}</dd>
              <dd className="sub">{t(T.porRound, { v: numero(parteDe(linha.mortes, rounds), 2, lingua) })}</dd>
            </div>
            <div>
              <dt>{t(T.kost)}</dt>
              <dd>{porCento(linha.kost, 0, lingua)}</dd>
              <dd className="sub">{medias.kost !== null && <Pontos valor={linha.kost} media={medias.kost} />}</dd>
            </div>
            <div>
              <dt>{t(T.sobrevivencia)}</dt>
              <dd>{porCento(linha.srv, 0, lingua)}</dd>
              <dd className="sub">{medias.srv !== null && <Pontos valor={linha.srv} media={medias.srv} />}</dd>
            </div>
            <div>
              <dt>{t(T.primeirosDuelos)}</dt>
              <dd>{duelos ? porCento(linha.opk / duelos, 0, lingua) : <span className="vazio">{t(T.nenhum)}</span>}</dd>
              <dd className="sub">{duelos > 0 && medias.duelos !== null && <Pontos valor={linha.opk / duelos} media={medias.duelos} />}</dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
