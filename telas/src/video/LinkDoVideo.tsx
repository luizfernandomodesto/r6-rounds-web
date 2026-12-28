import type { AnchorHTMLAttributes } from 'react';
import { type Dia, formatarDia } from '../../../shared/painel/src/index.ts';
import { paginaDoVideo } from './youtube';

/** "Bank R7 vs Fulanos, 01/05/31", e o lance, se o vídeo for de um: "..., Pipoca 1:12". */
export function tituloDoVideo(de: { mapa: string; numero?: number | null; adversario: string; dia: Dia | null }, lance = ''): string {
  const jogo = [de.mapa, typeof de.numero === 'number' && `R${de.numero}`, de.adversario && `vs ${de.adversario}`].filter(Boolean).join(' ');
  return [jogo, de.dia !== null && formatarDia(de.dia), lance].filter(Boolean).join(', ');
}

/** O link de um vídeo, em outra guia. O do YouTube abre na guia do vídeo, no segundo certo; no celular, no aplicativo do YouTube. */
export function LinkDoVideo({ url, titulo = '', ...resto }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { url: string; titulo?: string }) {
  const noCelular = window.matchMedia('(pointer: coarse)').matches;
  const pagina = noCelular ? null : paginaDoVideo(url, titulo);
  // o navegador só deixa o vídeo começar sozinho se souber que a guia veio de um clique no próprio site: "same-origin" conta isso ao site, e
  // nada a outro endereço. "noreferrer" esconderia, e o vídeo ficaria parado à espera do play
  if (pagina) return <a {...resto} href={pagina} target="_blank" rel="noopener" referrerPolicy="same-origin" />;
  return <a {...resto} href={url} target="_blank" rel="noopener noreferrer" />;
}
