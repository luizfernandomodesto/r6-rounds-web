import type { ReactNode } from 'react';
import { classes } from './classes';
import { type CorDoNumero, Faisca } from './Faisca';

interface Props {
  cor: CorDoNumero;
  icone: ReactNode;
  /** O nome do número, ou uma das contas explicadas (`TituloExplicado`). */
  titulo: ReactNode;
  /** O número grande, já formatado (com o % pequeno). */
  valor: ReactNode;
  /** A tendência no tempo (de 0 a 1). Menos de 2 pontos: sem linha. */
  tendencia: readonly number[];
  rotuloDaTendencia: string;
  /** De quantos rounds, duelos ou scrims saiu. */
  rodape: ReactNode;
  /** Fora do filtro: continua no lugar, apagado. */
  apagado?: boolean;
}

export const CartaoNumero = ({ cor, icone, titulo, valor, tendencia, rotuloDaTendencia, rodape, apagado = false }: Props) => (
  <article className={classes('cartao', 'kpi', cor, apagado && 'apagado')}>
    <header>
      <h2>{titulo}</h2>
      <span className="icq" aria-hidden="true">
        {icone}
      </span>
    </header>
    <div className="kpi-corpo">
      <b className="num">{valor}</b>
      <Faisca valores={tendencia} cor={cor} rotulo={rotuloDaTendencia} />
    </div>
    <p>{rodape}</p>
  </article>
);
