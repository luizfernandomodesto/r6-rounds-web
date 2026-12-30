import { type ReactNode, useEffect, useRef } from 'react';
import { useT } from '../nucleo/lingua';
import { comum } from '../textos/comum';
import { Botao } from './Botao';

interface Props {
  aberta: boolean;
  titulo: string;
  children?: ReactNode;
  confirmar: string;
  /** O nome do botão que só fecha (padrão: "Cancel"). */
  fechar?: string;
  /** true = botão vermelho (remover, bloquear). */
  perigo?: boolean;
  /** O botão de confirmar fica parado (salvando, ou falta algo). */
  parada?: boolean;
  aoConfirmar: () => void;
  aoFechar: () => void;
}

/** Janela de confirmação: um <dialog> de verdade (prende o foco, fecha com Esc). */
export function Janela({ aberta, titulo, children, confirmar, fechar, perigo, parada = false, aoConfirmar, aoFechar }: Props) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const janela = ref.current;
    if (!janela) return;
    if (aberta && !janela.open) janela.showModal();
    if (!aberta && janela.open) janela.close();
  }, [aberta]);
  return (
    <dialog
      ref={ref}
      className="janela"
      onClose={() => {
        // o aviso de que fechou chega um instante depois: se ela já abriu de novo, é o da vez anterior
        if (!ref.current?.open) aoFechar();
      }}
      onClick={(e) => {
        if (e.target === ref.current) aoFechar(); // toque no fundo escuro
      }}
    >
      <h2>{titulo}</h2>
      {children && <div className="janela-texto">{children}</div>}
      <div className="janela-acoes">
        <Botao onClick={aoFechar}>{fechar ?? t(comum.cancelar)}</Botao>
        <Botao variante={perigo ? 'perigo' : 'primario'} disabled={parada} onClick={aoConfirmar}>
          {confirmar}
        </Botao>
      </div>
    </dialog>
  );
}
