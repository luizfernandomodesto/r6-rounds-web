import { classes } from './classes';
import { corDe, iniciais } from './iniciais';

/** Retrato próprio: as iniciais num círculo de cor. Sem foto. `indice` fixa a cor; sem ele, sai do nome. */
export const Avatar = ({ nome, indice, tamanho }: { nome: string; indice?: number; tamanho?: 'mini' | 'grande' }) => (
  <span className={classes('avatar', tamanho, `av-${corDe(nome, indice)}`)} aria-hidden="true">
    {iniciais(nome)}
  </span>
);
