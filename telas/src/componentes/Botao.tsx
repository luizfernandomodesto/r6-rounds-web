import type { ButtonHTMLAttributes } from 'react';
import { classes } from './classes';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primario: um por tela. suave: o resto. perigo: confirmação de remover ou bloquear. */
  variante?: 'primario' | 'suave' | 'perigo';
  grande?: boolean;
}

export function Botao({ variante = 'suave', grande, className, type = 'button', children, ...resto }: Props) {
  return (
    <button type={type} className={classes('botao', variante, grande && 'grande', className)} {...resto}>
      {children}
    </button>
  );
}
