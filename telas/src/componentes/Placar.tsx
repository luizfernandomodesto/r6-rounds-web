import type { MapaJogado } from '../../../shared/painel/src/index.ts';
import { ENTRE_PLACARES, placar } from '../nucleo/formatos';
import { useT } from '../nucleo/lingua';
import { inicio as I } from '../textos/inicio';

const LETRA = { W: I.letraW, L: I.letraL, T: I.letraT } as const;
const NOME = { W: I.vitoria, L: I.derrota, T: I.empate } as const;

/** Metades, placar e o selo V/E/D de um mapa jogado. */
export function Placar({ jogo }: { jogo: MapaJogado }) {
  const t = useT();
  const { atk, def, resultado } = jogo;
  const nos = atk && def ? atk.nos + def.nos : null;
  const eles = atk && def ? atk.eles + def.eles : null;
  return (
    <>
      <span className="u-lados">
        {atk && (
          <span className="atk">
            {t(I.atq)} {placar(atk.nos, atk.eles)}
          </span>
        )}
        {def && (
          <span className="def">
            {t(I.def)} {placar(def.nos, def.eles)}
          </span>
        )}
      </span>
      <span className="u-placar">
        {nos}
        {nos !== null && <i>{ENTRE_PLACARES}</i>}
        {eles}
      </span>
      {resultado ? (
        <span className={`res res-${resultado}`} title={t(NOME[resultado])}>
          <span className="so-leitor">{t(NOME[resultado])}</span>
          <span aria-hidden="true">{t(LETRA[resultado])}</span>
        </span>
      ) : (
        <span />
      )}
    </>
  );
}
