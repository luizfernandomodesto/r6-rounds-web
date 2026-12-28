import { classes } from './classes';
import { corDe, iniciais } from './iniciais';
import { fotoDoJogador } from './jogadores';

/** As iniciais num círculo de cor. `indice` fixa a cor; sem ele, sai do nome. */
export const Avatar = ({ nome, indice, tamanho }: { nome: string; indice?: number; tamanho?: 'mini' | 'grande' }) => (
  <span className={classes('avatar', tamanho, `av-${corDe(nome, indice)}`)} aria-hidden="true">
    {iniciais(nome)}
  </span>
);

const Foto = ({ src, tamanho }: { src: string; tamanho?: 'mini' | 'grande' | undefined }) => (
  <img className={classes('avatar', tamanho)} src={src} alt="" width={38} height={38} loading="lazy" decoding="async" />
);

/** O rosto do jogador da planilha; sem foto, as iniciais. */
export function AvatarDoJogador({ nome, indice, tamanho }: { nome: string; indice: number; tamanho?: 'mini' | 'grande' }) {
  const foto = fotoDoJogador(nome);
  if (!foto) return <Avatar nome={nome} indice={indice} {...(tamanho && { tamanho })} />;
  return <Foto src={foto} tamanho={tamanho} />;
}

/** A conta de alguém: a foto do jogador ligado a ela; sem jogador (ou sem foto), as iniciais da pessoa. */
export function AvatarDaConta({ nome, jogador, indice }: { nome: string; jogador: string | null; indice?: number }) {
  const foto = jogador && fotoDoJogador(jogador);
  return foto ? <Foto src={foto} /> : <Avatar nome={nome} {...(indice !== undefined && { indice })} />;
}
