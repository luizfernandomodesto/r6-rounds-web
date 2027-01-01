import { bombCurto, formatarDia } from '../../../../shared/painel/src/index.ts';
import { linkSeguro } from '../../../../shared/colunas.ts';
import { classes } from '../../componentes/classes';
import { IconePlay, IconeSeta } from '../../componentes/Icones';
import { useT } from '../../nucleo/lingua';
import { useTeamDisplayName } from '../../nucleo/logos';
import { Link } from '../../nucleo/rota';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { LinkDoVideo } from '../../video/LinkDoVideo';
import type { ContasDosMapas } from './contas';

/** Os últimos rounds perdidos, cada um com o vídeo; com mais de um mapa na tela, também com o nome do mapa. */
export function Perdidos({ contas, todos, um }: { contas: ContasDosMapas; todos: string; um: boolean }) {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  return (
    <section className="cartao g-perd perdidos">
      <div className="cab">
        <h2>{t(T.perdidos)}</h2>
        <Link some className="link" para={todos}>
          {t(T.todosOsRounds)}
          <IconeSeta />
        </Link>
      </div>
      {contas.perdidos.length === 0 ? (
        <p className="sem-grafico">{t(T.semPerdidos)}</p>
      ) : (
        <ol>
          {contas.perdidos.map((r, k) => {
            const url = linkSeguro(r.url);
            const bomb = [um ? '' : r.mapa, bombCurto(r.bomb)].filter(Boolean).join(' / ');
            return (
              <li key={r.linha} className={classes(k >= 2 && 'extra-cel')}>
                <span className="p-num">{t(T.roundN, { n: r.numero ?? '' })}</span>
                <span className="p-meio">
                  <strong>{bomb}</strong>
                  <span>
                    {r.lado && <span className={`lado-tag ${r.lado}`}>{t(r.lado === 'atk' ? I.ataque : I.defesa)}</span>} {r.adversario ? `vs ${nomeDe(r.adversario)}, ` : ''}
                    {formatarDia(r.dia)}
                  </span>
                </span>
                {url ? (
                  <LinkDoVideo className="ver" url={url} aria-label={`${t(T.verRound)}: ${bomb}, ${formatarDia(r.dia)}`}>
                    <IconePlay />
                  </LinkDoVideo>
                ) : (
                  <span title={t(T.semVideo)} />
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
