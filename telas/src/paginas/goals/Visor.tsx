/** A imagem ou o vídeo de um goal, grande, por cima da página. Fecha com Esc, com o X e com um toque fora. */
import { useEffect, useRef, useState } from 'react';
import type { Anexo } from '../../../../shared/goals';
import { IconeFechar } from '../../componentes/Icones';
import { useT } from '../../nucleo/lingua';
import { goals as T } from '../../textos/goals';
import { enderecoDoAnexo } from './envio';

export function Visor({ anexo, aoFechar }: { anexo: Anexo; aoFechar: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [falhou, setFalhou] = useState(false);
  /** A largura do vídeo para cada um de altura; null = ainda não se sabe. */
  const [forma, setForma] = useState<number | null>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  const endereco = enderecoDoAnexo(anexo.id);
  const aoErrar = () => setFalhou(true);
  return (
    <dialog
      ref={ref}
      className="gl-visor"
      aria-label={anexo.nome}
      onClose={aoFechar}
      onClick={(e) => {
        // tudo o que não é a imagem, o vídeo ou um botão é "fora"
        if (e.target instanceof Element && !e.target.closest('img, video, a, button')) ref.current?.close();
      }}
    >
      <div className="gl-visor-alto">
        <span>{anexo.nome}</span>
        <button type="button" aria-label={t(T.fechar)} onClick={() => ref.current?.close()}>
          <IconeFechar />
        </button>
      </div>
      {falhou ? (
        <p className="gl-visor-falhou" role="alert">
          {t(anexo.tipo === 'video' ? T.videoNaoAbriu : T.imagemNaoAbriu)}
          <a href={endereco} download>
            {t(T.baixar)}
          </a>
        </p>
      ) : anexo.tipo === 'video' ? (
        <video
          src={endereco}
          controls
          autoPlay
          playsInline
          onError={aoErrar}
          onLoadedMetadata={({ currentTarget: v }) => setForma(v.videoWidth / v.videoHeight || null)}
          // do tamanho da imagem, e não da tela: em volta dele é "fora"
          style={forma ? { width: `min(100% - 32px, (100dvh - 90px) * ${forma})`, height: 'auto', aspectRatio: forma } : undefined}
        />
      ) : (
        <img src={endereco} alt={anexo.nome} onError={aoErrar} />
      )}
    </dialog>
  );
}
