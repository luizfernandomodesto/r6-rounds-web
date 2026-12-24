import { LOGO_GENERICA, logoDoTime } from './times';

/** Decorativa: o nome do time vem sempre escrito ao lado. Time sem logo conhecida fica com o escudo que o jogo dá a eles. */
export function LogoDoTime({ time }: { time: string }) {
  return <img className="time-logo" src={logoDoTime(time) ?? LOGO_GENERICA} alt="" width={44} height={33} loading="lazy" decoding="async" />;
}
