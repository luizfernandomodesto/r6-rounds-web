/** A linha do pé: o que está em na busca de VODs e não entra nos números ("Not counted: Consulate (9), no tier (2)"). */
import { useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import type { ContasDoInicio } from './contas';

export function useLinhaDosNaoContados({ foraDaLista, naoContados }: Pick<ContasDoInicio, 'foraDaLista' | 'naoContados'>): string[] {
  const t = useT();
  const partes = foraDaLista.map((f) => `${f.mapa} (${f.scrims})`);
  const { semTier, semPlacar, semMapa } = naoContados;
  if (semTier) partes.push(t(I.semTier, { n: semTier }));
  if (semPlacar) partes.push(t(I.semPlacar, { n: semPlacar }));
  if (semMapa) partes.push(t(I.semMapa, { n: semMapa }));
  return partes.length ? [t(I.foraDasContas, { lista: partes.join(', ') })] : [];
}
