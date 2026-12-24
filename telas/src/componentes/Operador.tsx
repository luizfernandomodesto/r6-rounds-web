import { classes } from './classes';
import { logoDoOperador } from './operadores';

/** A logo do operador; sigla que não tem logo fica com as letras. Decorativo: a sigla vem escrita ao lado. */
export function LogoDoOperador({ operador, lado }: { operador: string; lado: 'atk' | 'def' }) {
  const logo = logoDoOperador(operador, lado);
  return logo ? (
    <img className="op-logo" src={logo} alt="" width={30} height={30} loading="lazy" decoding="async" />
  ) : (
    <span className={classes('op-ic', lado)} aria-hidden="true">
      {operador.slice(0, 2).toUpperCase()}
    </span>
  );
}

/** A logo com a sigla do lado; "-" (sem ban) e "?" não são personagem e ficam sem logo. */
export const Operador = ({ operador, lado }: { operador: string; lado: 'atk' | 'def' }) => (
  <span className="operador">
    {/\p{L}/u.test(operador) && <LogoDoOperador operador={operador} lado={lado} />}
    {operador.toUpperCase()}
  </span>
);
