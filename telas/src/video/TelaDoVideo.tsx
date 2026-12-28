/** A guia de um vídeo: o player do YouTube na tela toda, no segundo pedido. */
import { useEffect, useRef, useState } from 'react';
import { useLingua, useT } from '../nucleo/lingua';
import { comum } from '../textos/comum';
import { conferirOComeco, DO_PLAYER, enderecoDoPlayer, type VideoDoYoutube } from './youtube';

export function TelaDoVideo({ video }: { video: VideoDoYoutube & { titulo: string } }) {
  const t = useT();
  const { lingua } = useLingua();
  const titulo = video.titulo || t(comum.video);
  const quadro = useRef<HTMLIFrameElement>(null);
  const [recusou, setRecusou] = useState(false);
  const casa = DO_PLAYER[recusou ? 1 : 0];
  useEffect(() => {
    document.title = titulo;
  }, [titulo]);
  useEffect(() => (quadro.current ? conferirOComeco(quadro.current, casa, video.segundo, () => setRecusou(true)) : undefined), [casa, video]);
  return (
    <iframe
      // outro player, outra moldura: assim o "voltar" do navegador não passa pelo que recusou
      key={casa}
      ref={quadro}
      className="tela-do-video"
      src={enderecoDoPlayer(video, casa, window.location.origin, lingua)}
      title={titulo}
      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
      // o site não diz de onde vem em nenhum pedido, e o player não toca sem saber
      referrerPolicy="strict-origin-when-cross-origin"
      // os atalhos do player (espaço, setas) valem sem precisar clicar nele antes
      onLoad={(e) => e.currentTarget.focus()}
    />
  );
}
