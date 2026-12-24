import type { ReactNode } from 'react';
import { classes } from './classes';
import { IconeCerto } from './Icones';

interface Props {
  marcada: boolean;
  /** Só uma parte do grupo está marcada. */
  parcial?: boolean;
  texto: string;
  /** Quantos há, à direita. */
  n?: number;
  imagem?: ReactNode;
  aoMudar: () => void;
}

/** Uma linha de lista com caixinha. */
export const Caixinha = ({ marcada, parcial = false, texto, n, imagem, aoMudar }: Props) => (
  <label className={classes('cx-item', marcada && 'marcada')}>
    <input
      type="checkbox"
      checked={marcada}
      ref={(e) => {
        if (e) e.indeterminate = parcial && !marcada;
      }}
      onChange={aoMudar}
    />
    <span className="cx" aria-hidden="true">
      {marcada ? <IconeCerto /> : parcial ? <i /> : null}
    </span>
    {imagem}
    <span className="cx-nome">{texto}</span>
    {n !== undefined && <small>{n}</small>}
  </label>
);
