import { type MouseEvent, type ReactNode, useState } from 'react';
import { flushSync } from 'react-dom';
import { Botao } from '../../componentes/Botao';

/** As primeiras de uma lista e, no fim dela, o botão que mostra todas. */
export function ComTodos<L>({ itens, antes, mais, menos, children }: { itens: readonly L[]; antes: number; mais: string; menos: string; children: (aVista: readonly L[], tudo: boolean) => ReactNode }) {
  const [tudo, setTudo] = useState(false);
  // o botão fica no fim da lista: ao fechar, a tela vai com ele; senão a pessoa cairia lá embaixo, em outro quadro
  const abreOuFecha = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    flushSync(() => setTudo(!tudo));
    if (tudo) currentTarget.scrollIntoView({ block: 'center' });
  };
  return (
    <>
      {children(tudo ? itens : itens.slice(0, antes), tudo)}
      {itens.length > antes && (
        <div className="rk-pe">
          <Botao aria-expanded={tudo} onClick={abreOuFecha}>
            {tudo ? menos : mais}
          </Botao>
        </div>
      )}
    </>
  );
}
