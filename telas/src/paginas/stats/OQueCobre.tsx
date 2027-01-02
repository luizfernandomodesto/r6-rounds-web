/** Quantos rounds um quadro cobre, quando a fonte não detalhou todos: 20% em cima de 5 rounds não é o evento inteiro. */
import { useT } from '../../nucleo/lingua';
import { statsPage as T } from '../../textos/statsPage';
import type { Cobertura } from './contas';

export function OQueCobre({ cobre }: { cobre: Cobertura | null }) {
  const t = useT();
  return cobre && <p className="nota sub st-cobre">{t(T.cobre, { n: cobre.n, total: cobre.total })}</p>;
}
