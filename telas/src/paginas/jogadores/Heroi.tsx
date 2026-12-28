import { conversaoDeOpk, formatarRelogio } from '../../../../shared/painel/src/index.ts';
import { BarraDividida } from '../../componentes/Barras';
import { TituloExplicado } from '../../componentes/TituloExplicado';
import { IconePessoa, IconeRelogio } from '../../componentes/Icones';
import { classes } from '../../componentes/classes';
import { Miniatura } from '../../componentes/Miniatura';
import { Operador } from '../../componentes/Operador';
import { Retrato } from '../../componentes/Retrato';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { jogadores as T } from '../../textos/jogadores';
import { type ContasDoJogador, parteDe } from './contas';
import { GoalsDele } from './GoalsDele';

/** A diferença para o time em pontos percentuais ("+2% vs time"). */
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

/** Os primeiros duelos dele: quantos ganhou (OPK) e perdeu (OPD) e a parte ganha contra a do time. */
function PrimeirosDuelos({ contas }: { contas: ContasDoJogador }) {
  const t = useT();
  const { lingua } = useLingua();
  const { opk, opd } = contas.linha;
  const conversao = conversaoDeOpk(contas.linha);
  const media = contas.medias.duelos;
  return (
    <div className="jh-duelos">
      <h3>{t(T.primeirosDuelos)}</h3>
      {conversao === null ? (
        <p>{t(T.nenhum)}</p>
      ) : (
        <>
          <dl>
            <div className="bom">
              <dt>{t(T.opk)}</dt>
              <dd>{opk}</dd>
            </div>
            <div className="ruim">
              <dt>{t(T.opd)}</dt>
              <dd>{opd}</dd>
            </div>
          </dl>
          <BarraDividida
            classe="jh-barra"
            partes={[
              { cor: 'bom', nome: t(T.opk), v: opk },
              { cor: 'ruim', nome: t(T.opd), v: opd },
            ]}
          />
          <p>
            <span>
              <TituloExplicado qual="opk" /> <b>{porCento(conversao, 0, lingua)}</b>
            </span>
            {media !== null && <Pontos valor={conversao} media={media} />}
          </p>
        </>
      )}
    </div>
  );
}

/** Quem é e o número principal: o Rating contra a média do time. `cor`: a classe da cor dele (coresDosJogadores). */
export function HeroiDoJogador({ contas, cor }: { contas: ContasDoJogador; cor: string }) {
  const t = useT();
  const { lingua } = useLingua();
  const { p, nome, linha, perfil, medias, relogioDoDuelo, roundsComKills, porRound, objetivosDoTime } = contas;
  const dif = linha.rating - (medias.rating ?? linha.rating);
  const { operadorAtk, operadorDef, melhorMapa } = perfil;
  const info = [
    melhorMapa && {
      icone: <Miniatura mapa={melhorMapa.mapa} />,
      foto: true,
      titulo: t(T.melhorMapa),
      valor: melhorMapa.mapa,
      sub: t(T.comRating, { v: numero(melhorMapa.rating, 2, lingua) }),
    },
    relogioDoDuelo && {
      icone: <IconeRelogio />,
      titulo: t(T.relogioDoDuelo),
      valor: formatarRelogio(relogioDoDuelo.media),
      sub: t(T.nRounds, { n: relogioDoDuelo.rounds }),
    },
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
    <section className={classes('principal g-jhero', cor)}>
      <div className="jh-quem">
        <Retrato nome={nome} indice={p} />
        <div className="jh-txt">
          <div className="jh-nome">
            <h2>{nome}</h2>
            <GoalsDele nome={nome} />
          </div>
          <ul className="jh-info">
            {info.map((x) => (
              <li key={x.titulo} className={'foto' in x ? 'foto' : undefined}>
                <span className="jh-ic" aria-hidden="true">
                  {x.icone}
                </span>
                <span>
                  <small>{x.titulo}</small>
                  <b>{x.valor}</b>
                  {'sub' in x && <small>{x.sub}</small>}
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
          <div className="jh-meio">
            <div className="jh-rating">
              <p>
                <b className="num">{numero(linha.rating, 2, lingua)}</b>
                <span className="rot">
                  <TituloExplicado qual="rating" />
                </span>
              </p>
              {medias.rating !== null && (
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
            <PrimeirosDuelos contas={contas} />
          </div>
          <dl className="jh-faixa">
            <div>
              <dt>{t(T.kd)}</dt>
              <dd>{numero(linha.kd, 2, lingua)}</dd>
              <dd className="sub">{medias.kd !== null && t(T.doTimeInteiro, { v: numero(medias.kd, 2, lingua) })}</dd>
            </div>
            <div>
              <dt>{t(T.kills)}</dt>
              <dd>{linha.kills}</dd>
              <dd className="sub">{t(T.porRound, { v: numero(porRound.kills, 2, lingua) })}</dd>
            </div>
            <div>
              <dt>{t(T.mortes)}</dt>
              <dd>{linha.mortes}</dd>
              <dd className="sub">{t(T.porRound, { v: numero(porRound.mortes, 2, lingua) })}</dd>
            </div>
            <div>
              <dt>
                <TituloExplicado qual="kost" />
              </dt>
              <dd>{porCento(linha.kost, 0, lingua)}</dd>
              <dd className="sub">{medias.kost !== null && <Pontos valor={linha.kost} media={medias.kost} />}</dd>
            </div>
            <div>
              <dt>
                <TituloExplicado qual="troca" />
              </dt>
              <dd>{linha.mortes > 0 && linha.mortesSabidas === 0 ? '-' : linha.trocas}</dd>
              <dd className="sub">{linha.mortesSabidas > 0 && t(T.dasMortes, { p: porCento(parteDe(linha.trocas, linha.mortesSabidas), 0, lingua) })}</dd>
            </div>
            <div>
              <dt>{t(T.sobrevivencia)}</dt>
              <dd>{porCento(linha.srv, 0, lingua)}</dd>
              <dd className="sub">{medias.srv !== null && <Pontos valor={linha.srv} media={medias.srv} />}</dd>
            </div>
            <div>
              <dt>{t(T.objetivos)}</dt>
              <dd>{linha.objetivos}</dd>
              <dd className="sub">{objetivosDoTime > 0 && t(T.doTotalDoTime, { p: porCento(parteDe(linha.objetivos, objetivosDoTime), 0, lingua) })}</dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
