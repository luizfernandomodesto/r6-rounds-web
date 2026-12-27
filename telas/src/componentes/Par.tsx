/**
 * Ganhos e perdidos lado a lado ("142 / 134", "7–5"). Em qualquer lugar do site, o que foi ganho é verde e o que foi perdido é
 * vermelho, até dentro de uma coluna de ataque ou de defesa. Todo par de números assim passa por aqui. A exceção é o `Placar`.
 */
import { ENTRE_PLACARES, porCento } from '../nucleo/formatos';
import type { Lingua } from '../textos/tipos';

interface Props {
  ganhos: number;
  perdidos: number;
  /** Escrito como placar, com o traço no meio. */
  placar?: boolean;
  /** Com a porcentagem de cada um entre parênteses ("9 (56%) / 7 (44%)"), escrita nesta língua. */
  porcento?: Lingua;
}

export function Par({ ganhos, perdidos, placar = false, porcento }: Props) {
  const total = ganhos + perdidos;
  // a segunda é o que falta para 100: 5 e 3 dão 63% e 37%, nunca 63% e 38%
  const dosGanhos = Math.round((100 * ganhos) / total);
  const parte = (inteiro: number) => porcento && total > 0 && <small> ({porCento(inteiro / 100, 0, porcento)})</small>;
  return (
    <span className="par">
      <span className="ganhos">
        {ganhos}
        {parte(dosGanhos)}
      </span>
      <i>{placar ? ENTRE_PLACARES : ' / '}</i>
      <span className="perdidos">
        {perdidos}
        {parte(100 - dosGanhos)}
      </span>
    </span>
  );
}

/** O placar de um scrim na busca de VODs, inteiro na cor do resultado: verde ganho, vermelho perdido, cinza empate. */
export const Placar = ({ nos, eles }: { nos: number; eles: number }) => (
  <span className={`plc plc-${nos > eles ? 'W' : nos < eles ? 'L' : 'T'}`}>
    {nos}
    {ENTRE_PLACARES}
    {eles}
  </span>
);
