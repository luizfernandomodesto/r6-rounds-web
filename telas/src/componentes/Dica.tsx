import { useEffect, useState } from 'react';

/** O balão que aparece sobre um ponto de gráfico (passar o mouse, focar com o teclado ou tocar). */
export interface DicaAberta {
  texto: string;
  x: number;
  y: number;
}

export function useDica() {
  const [dica, setDica] = useState<DicaAberta | null>(null);
  // rolar a página ou tocar fora tira o balão
  useEffect(() => {
    if (!dica) return;
    const tirar = () => setDica(null);
    window.addEventListener('scroll', tirar, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', tirar, { capture: true });
  }, [dica]);
  const abrir = (alvo: HTMLElement, texto: string) => {
    const r = alvo.getBoundingClientRect();
    setDica({ texto, x: r.left + r.width / 2, y: r.top });
  };
  return { dica, abrir, fechar: () => setDica(null) };
}

export function Dica({ dica }: { dica: DicaAberta | null }) {
  if (!dica) return null;
  const largura = typeof window === 'undefined' ? 0 : window.innerWidth;
  const esquerda = Math.max(8, Math.min(dica.x - 130, largura - 268));
  return (
    <div className="dica" role="tooltip" style={{ left: esquerda, top: Math.max(8, dica.y - 46) }}>
      {dica.texto}
    </div>
  );
}
