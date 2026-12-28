import type { AnchorHTMLAttributes } from 'react';
import { linkDoYoutube, videoDoYoutube } from './youtube';

/**
 * O link de um vídeo, sempre em outra guia: é o único jeito de pôr um na tela. O do YouTube abre a página do YouTube (no celular, o
 * aplicativo), com o endereço escrito de novo pelo site, no segundo do link. O que não é do YouTube, ou que o site não sabe ler por inteiro,
 * vai como está.
 */
export function LinkDoVideo({ url, ...resto }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'target' | 'rel'> & { url: string }) {
  const video = videoDoYoutube(url);
  return <a {...resto} href={video ? linkDoYoutube(video) : url} target="_blank" rel="noopener noreferrer" />;
}
