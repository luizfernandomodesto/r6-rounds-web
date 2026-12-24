import { useSyncExternalStore } from 'react';
import { guardar, lerGuardado } from './guardado';

export type Tema = 'claro' | 'escuro';

const CHAVE = 'tema';

/** Claro é o padrão de todo mundo; escuro só para quem tocou no botão. O tema do aparelho não conta, como a língua. */
export const qualTema = (guardado: string | null): Tema => (guardado === 'escuro' ? 'escuro' : 'claro');

/** A cor da barra do navegador no celular: a mesma de --fundo em cada tema (tokens.css). */
export const COR_DA_BARRA: Readonly<Record<Tema, string>> = { claro: '#F4F6FB', escuro: '#0E1220' };

const raiz = () => document.documentElement;
/** O tema que está na tela. A marca é posta por public/tema.js antes da primeira pintura e, depois, por `pintar`. */
export const temaNaTela = (): Tema => qualTema(raiz().getAttribute('data-tema'));

const ouvintes = new Set<() => void>();

/** Troca as cores da página de uma vez: as passagens de cor dos botões ficam paradas, para nada piscar no meio. */
export function pintar(tema: Tema): void {
  if (tema === temaNaTela()) return;
  raiz().setAttribute('data-trocando-tema', '');
  if (tema === 'escuro') raiz().setAttribute('data-tema', tema);
  else raiz().removeAttribute('data-tema');
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', tema === 'escuro' ? 'dark' : 'light');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COR_DA_BARRA[tema]);
  void raiz().offsetWidth; // as cores novas entram aqui, ainda sem passagem
  raiz().removeAttribute('data-trocando-tema');
  ouvintes.forEach((avisar) => avisar());
}

/** O toque no botão: vale na hora e fica no aparelho. */
export function trocarTema(): void {
  const novo = temaNaTela() === 'escuro' ? 'claro' : 'escuro';
  guardar(CHAVE, novo);
  pintar(novo);
}

/** Trocado em outra aba do mesmo aparelho (chave nula: o armazenamento todo foi apagado). */
const deOutraAba = (e: StorageEvent) => {
  if (e.key === CHAVE || e.key === null) pintar(qualTema(lerGuardado(CHAVE)));
};

function ouvir(avisar: () => void): () => void {
  if (ouvintes.size === 0) window.addEventListener('storage', deOutraAba);
  ouvintes.add(avisar);
  return () => {
    ouvintes.delete(avisar);
    if (ouvintes.size === 0) window.removeEventListener('storage', deOutraAba);
  };
}

export const useTema = (): Tema => useSyncExternalStore(ouvir, temaNaTela);
