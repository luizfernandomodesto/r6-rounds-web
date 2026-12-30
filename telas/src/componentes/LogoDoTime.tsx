import { useLogos } from '../nucleo/logos';
import { useTema } from '../nucleo/tema';
import { logoCompleta } from './times';

/** Decorativa: o nome do time vem sempre escrito ao lado. Time sem logo conhecida fica com o escudo que o jogo dá a eles. */
export function LogoDoTime({ time }: { time: string }) {
  const tema = useTema();
  return <img className="time-logo" src={logoCompleta(time, useLogos().enviadas)[tema]} alt="" width={44} height={33} loading="lazy" decoding="async" />;
}
