/**
 * Ganhos e perdidos lado a lado ("142 / 134", "7–5"). Em qualquer lugar do site, o que foi ganho é verde e o que foi perdido é
 * vermelho, até dentro de uma coluna de ataque ou de defesa. Todo par de números assim passa por aqui. A exceção é o `Placar`.
 */
import { ENTRE_PLACARES } from '../nucleo/formatos';

interface Props {
  ganhos: number;
  perdidos: number;
  /** Escrito como placar, com o traço no meio. */
  placar?: boolean;
}

export const Par = ({ ganhos, perdidos, placar = false }: Props) => (
  <span className="par">
    <span className="ganhos">{ganhos}</span>
    <i>{placar ? ENTRE_PLACARES : ' / '}</i>
    <span className="perdidos">{perdidos}</span>
  </span>
);

/** O placar de um scrim na busca de VODs, inteiro na cor do resultado: verde ganho, vermelho perdido, cinza empate. */
export const Placar = ({ nos, eles }: { nos: number; eles: number }) => (
  <span className={`plc plc-${nos > eles ? 'W' : nos < eles ? 'L' : 'T'}`}>
    {nos}
    {ENTRE_PLACARES}
    {eles}
  </span>
);
