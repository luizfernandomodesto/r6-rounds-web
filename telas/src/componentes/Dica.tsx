import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { encaixarDica, lugarDaDica } from './lugarDaDica';

/** O balão que aparece sobre um ponto de gráfico (passar o mouse, focar com o teclado ou tocar). */
export interface DicaAberta {
  texto: string;
  alvo: DOMRect;
}

export function useDica() {
  const [dica, setDica] = useState<DicaAberta | null>(null);
  // rolar a página ou tocar fora tira o balão
  useEffect(() => {
    if (!dica) return;
    const tirar = () => setDica(null);
    const aoTocar = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') tirar();
    };
    window.addEventListener('scroll', tirar, { passive: true, capture: true });
    document.addEventListener('pointerdown', aoTocar);
    return () => {
      window.removeEventListener('scroll', tirar, { capture: true });
      document.removeEventListener('pointerdown', aoTocar);
    };
  }, [dica]);
  const abrir = (alvo: HTMLElement | DOMRect, texto: string) => setDica({ texto, alvo: alvo instanceof DOMRect ? alvo : alvo.getBoundingClientRect() });
  return { dica, abrir, fechar: () => setDica(null) };
}

/** `ate`: a borda da direita que o balão não passa. */
export function Dica({ dica, ate }: { dica: { texto: ReactNode; alvo: DOMRect } | null; ate?: number | undefined }) {
  const balao = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (dica && balao.current) encaixarDica(balao.current, dica.alvo, (alvo, tamanho, tela) => lugarDaDica(alvo, tamanho, tela, ate));
  }, [dica, ate]);
  if (!dica) return null;
  return (
    <div className="dica" role="tooltip" ref={balao}>
      {dica.texto}
    </div>
  );
}
