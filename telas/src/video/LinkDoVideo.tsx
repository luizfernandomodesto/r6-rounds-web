import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { enderecoNoSegundo } from './youtube';

/**
 * O link de um vídeo, em outra guia. O do YouTube abre no segundo certo: na hora do clique (comum, com Ctrl ou do meio) o endereço vira o
 * do player, e logo volta. Ele não fica no link porque só abre a partir do site: copiado e colado, dá erro.
 * No celular o link fica como é, para abrir no aplicativo do YouTube.
 */
export function LinkDoVideo({ url, ...resto }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick' | 'onAuxClick'> & { url: string }) {
  const noSegundo = enderecoNoSegundo(url);
  const abrir = ({ currentTarget: link }: MouseEvent<HTMLAnchorElement>) => {
    if (!noSegundo || window.matchMedia('(pointer: coarse)').matches) return;
    link.href = noSegundo;
    window.setTimeout(() => (link.href = url));
  };
  return (
    <a
      {...resto}
      href={url}
      target="_blank"
      // o player só toca se souber de que site vem; ele recebe só o nome do site, sem a página
      {...(noSegundo ? { rel: 'noopener', referrerPolicy: 'origin' } : { rel: 'noopener noreferrer' })}
      onClick={abrir}
      onAuxClick={(e) => e.button === 1 && abrir(e)}
    />
  );
}
