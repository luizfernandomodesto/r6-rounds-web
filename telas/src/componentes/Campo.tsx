import { type InputHTMLAttributes, type ReactNode, useId } from 'react';
import { classes } from './classes';
import { IconeAlerta, IconeChevron } from './Icones';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  rotulo: string;
  ajuda?: string | undefined;
  /** Com texto, o campo fica marcado como errado e o texto aparece embaixo. */
  erro?: string | null | undefined;
  /** Dentro da caixa, à direita (o botão "Mostrar"). */
  dentro?: ReactNode;
}

/** Campo de texto com o rótulo em cima. */
export function Campo({ rotulo, ajuda, erro, dentro, ...entrada }: Props) {
  const id = useId();
  const descricao = [ajuda && !erro && `${id}-ajuda`, erro && `${id}-erro`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={classes('campo', erro && 'campo-errado')}>
      <label htmlFor={id}>{rotulo}</label>
      <span className="entrada">
        <input id={id} aria-invalid={erro ? true : undefined} aria-describedby={descricao} {...entrada} />
        {dentro}
      </span>
      {ajuda && !erro && (
        <span className="ajuda" id={`${id}-ajuda`}>
          {ajuda}
        </span>
      )}
      {erro && (
        <span className="erro-do-campo" id={`${id}-erro`} role="alert">
          <IconeAlerta />
          {erro}
        </span>
      )}
    </div>
  );
}

export interface Opcao {
  valor: string;
  nome: string;
  /** Na lista com caixinhas: a foto ou a logo antes do nome. */
  imagem?: ReactNode;
}

/** Seletor no formato "escolha" (o dos filtros). `rotulo` é o nome para leitor de tela; `ligada` = está filtrando, e ganha a cor. */
export function Escolha({ rotulo, valor, opcoes, aoMudar, desligada, ligada = false, id }: { rotulo: string; valor: string; opcoes: readonly Opcao[]; aoMudar: (v: string) => void; desligada?: boolean; ligada?: boolean; id?: string }) {
  return (
    <span className={classes('escolha', ligada && 'ligada')}>
      <select id={id} aria-label={rotulo} value={valor} disabled={desligada} onChange={(e) => aoMudar(e.target.value)}>
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.nome}
          </option>
        ))}
      </select>
      <IconeChevron />
    </span>
  );
}
