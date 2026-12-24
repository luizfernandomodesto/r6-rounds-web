import { useTema } from '../nucleo/tema';
import { LOGO_GENERICA, logoDoTime, logoNoTema } from './times';

/** Decorativa: o nome do time vem sempre escrito ao lado. Time sem logo conhecida fica com o escudo que o jogo dá a eles. */
export function LogoDoTime({ time }: { time: string }) {
  return <img className="time-logo" src={logoNoTema(logoDoTime(time) ?? LOGO_GENERICA, useTema())} alt="" width={44} height={33} loading="lazy" decoding="async" />;
}
