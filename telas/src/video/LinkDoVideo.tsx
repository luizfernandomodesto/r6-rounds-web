import type { AnchorHTMLAttributes } from 'react';
import { type Dia, formatarDia } from '../../../shared/painel/src/index.ts';
import { cliqueDeDentro } from '../nucleo/rota';
import { useAbrirVideo } from './Player';
import { videoDoYoutube } from './youtube';

/** "Bank R7 vs Fulanos, 01/05/31", e o lance, se o vídeo for de um: "..., Pipoca 1:12". */
export function tituloDoVideo(de: { mapa: string; numero?: number | null; adversario: string; dia: Dia | null }, lance = ''): string {
  const jogo = [de.mapa, typeof de.numero === 'number' && `R${de.numero}`, de.adversario && `vs ${de.adversario}`].filter(Boolean).join(' ');
  return [jogo, de.dia !== null && formatarDia(de.dia), lance].filter(Boolean).join(', ');
}

/** O link de um vídeo: o do YouTube abre no próprio site, no segundo do link; o de outro site (e o Ctrl+clique) abre em outra aba. */
export function LinkDoVideo({ url, titulo = '', ...resto }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick'> & { url: string; titulo?: string }) {
  const abrir = useAbrirVideo();
  return (
    <a
      {...resto}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        const video = videoDoYoutube(url);
        if (!video || !cliqueDeDentro(e)) return;
        e.preventDefault();
        abrir({ video, link: url, titulo });
      }}
    />
  );
}
