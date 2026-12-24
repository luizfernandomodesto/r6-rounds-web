/** A linha do pé: o que está na busca de VODs e não entra nos números ("Not counted: no tier (2), no score (1)"). */
import { useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import type { ContasDoInicio } from './contas';

export function useLinhaDosNaoContados({ naoContados }: Pick<ContasDoInicio, 'naoContados'>): string[] {
  const t = useT();
  const partes: string[] = [];
  const { semTier, semPlacar, semMapa } = naoContados;
  if (semTier) partes.push(t(I.semTier, { n: semTier }));
  if (semPlacar) partes.push(t(I.semPlacar, { n: semPlacar }));
  if (semMapa) partes.push(t(I.semMapa, { n: semMapa }));
  return partes.length ? [t(I.foraDasContas, { lista: partes.join(', ') })] : [];
}
