import { useLayoutEffect, useRef, useState } from 'react';

/** A largura do elemento, em px (0 antes da primeira medida, que vem antes de a tela aparecer). */
export function useLargura<E extends HTMLElement>() {
  const ref = useRef<E>(null);
  const [largura, setLargura] = useState(0);
  useLayoutEffect(() => {
    const elemento = ref.current!;
    const medir = () => setLargura(elemento.clientWidth);
    medir();
    const olho = new ResizeObserver(medir);
    olho.observe(elemento);
    return () => olho.disconnect();
  }, []);
  return [ref, largura] as const;
}
