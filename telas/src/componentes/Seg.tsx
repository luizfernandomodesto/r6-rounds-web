import { useId } from 'react';
import { classes } from './classes';

/** Botões em fila, um ligado (Geral / Ataque / Defesa). */
export function Seg<V extends string>({ rotulo, opcoes, valor, aoMudar, classe }: { rotulo: string; opcoes: readonly { valor: V; nome: string }[]; valor: V; aoMudar: (v: V) => void; classe?: string }) {
  const nome = `seg${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <div className={classes('seg', classe)} role="radiogroup" aria-label={rotulo}>
      {opcoes.map((o) => (
        <label key={o.valor}>
          <input type="radio" name={nome} value={o.valor} checked={o.valor === valor} onChange={() => aoMudar(o.valor)} />
          <span>{o.nome}</span>
        </label>
      ))}
    </div>
  );
}
