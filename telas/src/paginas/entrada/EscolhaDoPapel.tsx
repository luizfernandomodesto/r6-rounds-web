import { useId } from 'react';
import { PAPEIS_DO_PEDIDO, type PapelDoPedido } from '../../../../shared/contrato';
import { classes } from '../../componentes/classes';
import { IconeAlerta } from '../../componentes/Icones';
import { useT } from '../../nucleo/lingua';
import { entrada as E } from '../../textos/entrada';
import { papeis } from '../../textos/papeis';

const QUEM_E = { player: E.quemEPlayer, staff: E.quemEStaff } as const;

/** Player ou staff: dois cartões, nenhum marcado antes, para ninguém pedir o tipo errado sem ver. */
export function EscolhaDoPapel({ valor, aoMudar, erro }: { valor: PapelDoPedido | ''; aoMudar: (p: PapelDoPedido) => void; erro: string | null }) {
  const t = useT();
  const id = useId();
  return (
    <div className={classes('campo', erro && 'campo-errado')} role="radiogroup" aria-labelledby={id} aria-describedby={erro ? `${id}-erro` : undefined}>
      <span className="rot" id={id}>
        {t(E.papel)}
      </span>
      <div className="papeis">
        {PAPEIS_DO_PEDIDO.map((p) => (
          <label key={p}>
            <input type="radio" name="papel" value={p} checked={valor === p} onChange={() => aoMudar(p)} />
            <span>
              <strong>{t(papeis[p])}</strong>
              <small>{t(QUEM_E[p])}</small>
            </span>
          </label>
        ))}
      </div>
      {erro && (
        <span className="erro-do-campo" id={`${id}-erro`} role="alert">
          <IconeAlerta />
          {erro}
        </span>
      )}
    </div>
  );
}
