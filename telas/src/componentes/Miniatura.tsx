import { classes } from './classes';
import { arteDoMapa } from './mapas';

/** Decorativa: o nome do mapa vem sempre escrito ao lado. */
export const Miniatura = ({ mapa, tamanho }: { mapa: string; tamanho?: 'grande' | 'mini' | 'arte-mapa' }) => (
  <img className={classes('thumb', tamanho)} src={arteDoMapa(mapa, tamanho === 'grande' || tamanho === 'arte-mapa')} alt="" width={112} height={80} loading="lazy" decoding="async" />
);
