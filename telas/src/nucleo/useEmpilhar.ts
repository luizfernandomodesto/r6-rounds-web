import { type RefObject, useLayoutEffect, useRef } from 'react';

/** A altura de cada linha da grade (a de .gl-pilhas no estilo), em px. */
const LINHA = 2;

/**
 * Uma grade em que cada filho tem a altura dele, e o seguinte entra embaixo do mais curto: sem isto, a linha inteira teria a altura do
 * maior, e sobraria um buraco embaixo dos outros. Cada filho ocupa tantas linhas finas quanto mede, e a ordem da página não muda.
 */
export function useEmpilhar<E extends HTMLElement>(): RefObject<E | null> {
  const ref = useRef<E>(null);
  useLayoutEffect(() => {
    const grade = ref.current;
    if (!grade) return;
    const filhos = [...grade.children].filter((f) => f instanceof HTMLElement);
    const medir = () => {
      const entre = Number.parseFloat(getComputedStyle(grade).getPropertyValue('--entre')) || 0;
      for (const f of filhos) f.style.gridRowEnd = `span ${Math.ceil((f.offsetHeight + entre) / LINHA)}`;
    };
    const olho = new ResizeObserver(medir);
    for (const f of filhos) olho.observe(f);
    medir();
    return () => olho.disconnect();
  });
  return ref;
}
