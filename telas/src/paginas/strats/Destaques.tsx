import { bombCurto } from '../../../../shared/painel/src/index.ts';
import { classes } from '../../componentes/classes';
import { Miniatura } from '../../componentes/Miniatura';
import { useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { strats as T } from '../../textos/strats';
import { Grande } from '../inicio/Grande';
import { destaquesDasStrats, MINIMO_DO_DESTAQUE, type Strat } from './contas';

function Onde({ s }: { s: Strat }) {
  const t = useT();
  return (
    <>
      {s.mapa}, {bombCurto(s.bomb) || t(T.semBomb)}, {t(s.lado === 'atk' ? I.ataque : I.defesa)}
    </>
  );
}

/** A melhor num bloco cheio; a pior e a mais feita ao lado. Tocar em qualquer uma abre a strat na lista. */
export function Destaques({ strats, aoAbrir }: { strats: readonly Strat[]; aoAbrir: (s: Strat) => void }) {
  const t = useT();
  const { melhor, pior, maisFeita } = destaquesDasStrats(strats);
  const minimo = t(T.noMinimo, { n: MINIMO_DO_DESTAQUE });
  const conta = (s: Strat) => t(T.deRounds, { w: s.w, n: s.w + s.l });
  return (
    <div className="g-destaques">
      {melhor && (
        <button type="button" className="principal d-melhor" onClick={() => aoAbrir(melhor)}>
          <Miniatura mapa={melhor.mapa} tamanho="grande" />
          <span className="d-num">
            <span className="d-rot">
              {t(T.melhor)} <small>{minimo}</small>
            </span>
            <b className="num">
              <Grande valor={melhor.winPctDecididos} />
            </b>
            <span>{conta(melhor)}</span>
          </span>
          <span className="d-quem">
            <strong>{melhor.strat}</strong>
            <span>
              <Onde s={melhor} />
            </span>
          </span>
        </button>
      )}
      {pior && (
        <button type="button" className={classes('cartao d-lado', pior.winPctDecididos < 0.5 && 'd-pior')} onClick={() => aoAbrir(pior)}>
          <span className="d-rot">
            {t(T.pior)} <small>{minimo}</small>
          </span>
          <b className="num">
            <Grande valor={pior.winPctDecididos} />
          </b>
          <span className="d-quem">
            <strong>{pior.strat}</strong>
            <span>
              <Onde s={pior} />
            </span>
          </span>
          <span className="d-conta">{conta(pior)}</span>
        </button>
      )}
      {maisFeita && (
        <button type="button" className="cartao d-lado d-mais" onClick={() => aoAbrir(maisFeita)}>
          <span className="d-rot">{t(T.maisFeita)}</span>
          <b className="num">
            {maisFeita.vezes}
            <small>{t(T.vezesFeita)}</small>
          </b>
          <span className="d-quem">
            <strong>{maisFeita.strat}</strong>
            <span>
              <Onde s={maisFeita} />
            </span>
          </span>
          <span className="d-conta">{conta(maisFeita)}</span>
        </button>
      )}
    </div>
  );
}
