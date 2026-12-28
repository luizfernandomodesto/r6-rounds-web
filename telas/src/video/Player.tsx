/** O vídeo aberto por cima da página, no segundo do link. Fecha com Esc, com o X, com um toque fora e com o "voltar". */
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { IconeFechar } from '../componentes/Icones';
import { useLingua, useT } from '../nucleo/lingua';
import { useVoltarFecha } from '../nucleo/useVoltarFecha';
import { comum } from '../textos/comum';
import { conferirOComeco, enderecoDoPlayer, type VideoDoYoutube } from './youtube';

export interface VideoAberto {
  video: VideoDoYoutube;
  /** O link como veio, para abrir no YouTube. */
  link: string;
  /** De que é o vídeo; '' = não se sabe. */
  titulo: string;
}

const Contexto = createContext<(video: VideoAberto) => void>(() => undefined);

/** Abre um vídeo do YouTube por cima da página. */
export const useAbrirVideo = () => useContext(Contexto);

/** O player fica fora das telas: virar o celular ou chegar uma planilha nova refaz as listas, e o vídeo continua. */
export function ComVideo({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState<VideoAberto | null>(null);
  const fechar = useCallback(() => setAberto(null), []);
  return (
    <Contexto.Provider value={setAberto}>
      {children}
      {aberto && <Player {...aberto} aoFechar={fechar} />}
    </Contexto.Provider>
  );
}

function Player({ video, link, titulo: dado, aoFechar }: VideoAberto & { aoFechar: () => void }) {
  const t = useT();
  const titulo = dado || t(comum.video);
  const { lingua } = useLingua();
  const janela = useRef<HTMLDialogElement>(null);
  const quadro = useRef<HTMLIFrameElement>(null);
  const fechar = () => janela.current?.close();
  useVoltarFecha(fechar);
  useEffect(() => {
    if (!janela.current || janela.current.open) return;
    janela.current.showModal();
    // na janela, e não no X: a barra de espaço, que pausa o vídeo, fecharia tudo
    janela.current.focus();
  }, []);
  useEffect(() => (quadro.current ? conferirOComeco(quadro.current, video.segundo) : undefined), [video]);
  return (
    <dialog
      ref={janela}
      className="visor visor-video"
      tabIndex={-1}
      aria-label={titulo}
      onClose={aoFechar}
      onClick={(e) => {
        if (e.target instanceof Element && !e.target.closest('a, button')) fechar();
      }}
    >
      <div className="visor-alto">
        <span>{titulo}</span>
        <a href={link} target="_blank" rel="noopener noreferrer">
          {t(comum.abrirNoYoutube)}
        </a>
        <button type="button" aria-label={t(comum.fechar)} onClick={fechar}>
          <IconeFechar />
        </button>
      </div>
      <iframe
        ref={quadro}
        src={enderecoDoPlayer(video, window.location.origin, lingua)}
        title={titulo}
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        // o site não diz de onde vem em nenhum pedido, e o player não toca sem saber
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </dialog>
  );
}
