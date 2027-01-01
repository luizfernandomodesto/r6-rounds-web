import { NOSSO_TIME } from '../../../shared/partidas.ts';
import { chaveDoTime } from '../../../shared/times.ts';
import { useLogos } from '../nucleo/logos';
import { useTema } from '../nucleo/tema';
import { logoCompleta } from './times';

/** Decorativa: o nome do time vem sempre escrito ao lado. Time sem logo conhecida fica com o escudo que o jogo dá a eles. */
export function LogoDoTime({ time }: { time: string }) {
  const tema = useTema();
  const logo = logoCompleta(time, useLogos().enviadas);
  // o time do site só aparece nas partidas oficiais, e a logo dele é a do alto da página
  const nossa = logo.generica && chaveDoTime(time) === chaveDoTime(NOSSO_TIME);
  return <img className="time-logo" src={nossa ? (tema === 'escuro' ? '/marca/100t-escuro.webp' : '/marca/100t.webp') : logo[tema]} alt="" width={44} height={33} loading="lazy" decoding="async" />;
}
