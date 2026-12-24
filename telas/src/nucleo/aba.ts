/** O ícone da aba do navegador: a logo do time só para quem entrou; do lado de fora fica o neutro do index.html. */
import { useEffect } from 'react';

const ICONES = [
  ['link[rel="icon"]', '/marca/icone.png'],
  ['link[rel="apple-touch-icon"]', '/marca/icone-180.png'],
] as const;

export function useIconeDoTime(): void {
  useEffect(() => {
    const antes = ICONES.map(([qual, daMarca]) => {
      const link = document.querySelector<HTMLLinkElement>(qual);
      const neutro = link?.getAttribute('href') ?? '';
      link?.setAttribute('href', daMarca);
      return () => link?.setAttribute('href', neutro);
    });
    return () => antes.forEach((voltar) => voltar());
  }, []);
}
