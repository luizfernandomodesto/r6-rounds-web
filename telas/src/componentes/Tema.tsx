import { useT } from '../nucleo/lingua';
import { trocarTema, useTema } from '../nucleo/tema';
import { comum } from '../textos/comum';
import { IconeLua, IconeSol } from './Icones';

/** O botão claro / escuro, sempre ao lado do EN | BR. Mostra para onde vai: a lua no claro, o sol no escuro. */
export function Tema() {
  const t = useT();
  const escuro = useTema() === 'escuro';
  const nome = t(escuro ? comum.clarear : comum.escurecer);
  return (
    <button type="button" className="tema" title={nome} aria-label={nome} onClick={trocarTema}>
      {escuro ? <IconeSol /> : <IconeLua />}
    </button>
  );
}
