import type { LinhaDeStrat } from '../../../shared/painel/src/index.ts';
import { porCento } from '../nucleo/formatos';
import { useLingua } from '../nucleo/lingua';
import { Trilho } from './Barras';
import { classes } from './classes';
import { MINIMO_PARA_A_COR } from './Operadores';

/** Só os rounds com W ou L na planilha: um round ainda sem resultado não conta contra a strat. */
export const roundsComResultado = (s: Pick<LinhaDeStrat, 'w' | 'l'>): number => s.w + s.l;

/** A winrate de uma strat, com a barra. Com poucos rounds ela sai sem cor (nas listas em que o mínimo já foi pedido, sempre com cor). */
export function WinrateDaStrat({ s, sempreComCor = false }: { s: LinhaDeStrat; sempreComCor?: boolean }) {
  const { lingua } = useLingua();
  const rounds = roundsComResultado(s);
  if (rounds === 0) return <>-</>;
  const cor = sempreComCor || rounds >= MINIMO_PARA_A_COR ? (s.winPctDecididos >= 0.5 ? 'bom' : 'ruim') : undefined;
  return (
    <span className="celula-barra">
      <Trilho valor={s.winPctDecididos} cor={cor} />
      <b className={classes(cor)}>{porCento(s.winPctDecididos, 0, lingua)}</b>
    </span>
  );
}
