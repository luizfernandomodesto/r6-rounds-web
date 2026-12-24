import { porCento } from '../../nucleo/formatos';
import { useLingua } from '../../nucleo/lingua';

/** O número grande com o % pequeno. */
export function Grande({ valor, casas = 0 }: { valor: number; casas?: number }) {
  const { lingua } = useLingua();
  return (
    <>
      {porCento(valor, casas, lingua).slice(0, -1)}
      <small>%</small>
    </>
  );
}
