import { type RefObject, useEffect, useRef, useState } from 'react';
import { useEndereco } from '../nucleo/rota';

interface MenuAberto {
  aberto: boolean;
  setAberto: (aberto: boolean) => void;
  /** Em volta do botão e do menu: tocar fora dela fecha. */
  caixa: RefObject<HTMLDivElement | null>;
  /** Quem abre: recebe o foco de volta com o Esc. */
  botao: RefObject<HTMLButtonElement | null>;
}

/** Um menu que abre embaixo de um botão do topo. Fecha ao tocar fora, com Esc e ao trocar de tela. */
export function useMenuAberto(): MenuAberto {
  const { caminho } = useEndereco();
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  // trocou de tela: o menu fecha
  const [onde, setOnde] = useState(caminho);
  if (onde !== caminho) {
    setOnde(caminho);
    setAberto(false);
  }
  useEffect(() => {
    if (!aberto) return;
    const aoTocar = (e: PointerEvent) => {
      if (e.target instanceof Node && !caixa.current?.contains(e.target)) setAberto(false);
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAberto(false);
      botao.current?.focus();
    };
    document.addEventListener('pointerdown', aoTocar);
    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('pointerdown', aoTocar);
      document.removeEventListener('keydown', aoTeclar);
    };
  }, [aberto]);

  return { aberto, setAberto, caixa, botao };
}
