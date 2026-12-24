import { classes } from './classes';
import { corDe, iniciais } from './iniciais';
import { fotoDoJogador } from './jogadores';

/** As iniciais num círculo de cor. `indice` fixa a cor; sem ele, sai do nome. Conta de usuário é sempre assim: foto é só de jogador. */
export const Avatar = ({ nome, indice, tamanho }: { nome: string; indice?: number; tamanho?: 'mini' | 'grande' }) => (
  <span className={classes('avatar', tamanho, `av-${corDe(nome, indice)}`)} aria-hidden="true">
    {iniciais(nome)}
  </span>
);

/** O rosto do jogador da planilha; sem foto, as iniciais. */
export function AvatarDoJogador({ nome, indice, tamanho }: { nome: string; indice: number; tamanho?: 'mini' | 'grande' }) {
  const foto = fotoDoJogador(nome);
  if (!foto) return <Avatar nome={nome} indice={indice} {...(tamanho && { tamanho })} />;
  return <img className={classes('avatar', tamanho)} src={foto} alt="" width={38} height={38} loading="lazy" decoding="async" />;
}
