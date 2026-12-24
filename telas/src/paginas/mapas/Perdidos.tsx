import { bombCurto, type Dados, formatarDia } from '../../../../shared/painel/src/index.ts';
import { linkSeguro } from '../../../../shared/colunas.ts';
import { classes } from '../../componentes/classes';
import { IconePlay, IconeSeta } from '../../componentes/Icones';
import { useT } from '../../nucleo/lingua';
import { Link } from '../../nucleo/rota';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import type { ContasDoMapa } from './contas';

/** Os últimos rounds perdidos no mapa, cada um com o vídeo. */
export function Perdidos({ contas, dados, todos }: { contas: ContasDoMapa; dados: Dados; todos: string }) {
  const t = useT();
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
          {contas.perdidos.map((i, k) => {
            const r = dados.rounds[i]!;
            const url = linkSeguro(r.url);
            const bomb = bombCurto(r.bomb);
            return (
              <li key={i} className={classes(k >= 2 && 'extra-cel')}>
                <span className="p-num">{t(T.roundN, { n: r.numero ?? '' })}</span>
                <span className="p-meio">
                  <strong>{bomb}</strong>
                  <span>
                    {r.lado && <span className={`lado-tag ${r.lado}`}>{t(r.lado === 'atk' ? I.ataque : I.defesa)}</span>} {r.adversario ? `vs ${r.adversario}, ` : ''}
                    {formatarDia(r.dia)}
                  </span>
                </span>
                {url ? (
                  <a className="ver" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${t(T.verRound)}: ${bomb}, ${formatarDia(r.dia)}`}>
                    <IconePlay />
                  </a>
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
