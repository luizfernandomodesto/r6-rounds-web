/** Depois de quanto tempo sem notícia da planilha o site avisa (ela fala a cada 10 minutos). */
export const PARADA_DEPOIS_DE = 60 * 60 * 1000;

/** De quanto em quanto tempo a página pergunta se chegou dado novo (só com a aba à vista). */
export const PERGUNTAR_A_CADA = 2 * 60 * 1000;

export function planilhaParou(conferidaEm: number | null, agora: number): boolean {
  return conferidaEm !== null && agora - conferidaEm > PARADA_DEPOIS_DE;
}

const dois = (n: number): string => String(n).padStart(2, '0');

/** Dia como na planilha (mm/dd/yy) e hora do relógio de quem está olhando, nas duas línguas. */
export function diaEHora(quando: number): { dia: string; hora: string } {
  const d = new Date(quando);
  return {
    dia: `${dois(d.getMonth() + 1)}/${dois(d.getDate())}/${dois(d.getFullYear() % 100)}`,
    hora: `${dois(d.getHours())}:${dois(d.getMinutes())}`,
  };
}
