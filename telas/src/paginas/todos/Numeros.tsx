import { CartaoNumero } from '../../componentes/CartaoNumero';
import { IconeAlvo, IconeAtaque, IconeDefesa } from '../../componentes/Icones';
import { useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import type { ContasDoInicio, Semana } from '../inicio/contas';
import { Grande } from '../inicio/Grande';

const tendencia = (semanas: readonly Semana[], qual: 'atk' | 'def' | 'duelos') => semanas.filter((s) => s[qual].n > 0).map((s) => s[qual].valor);

/** Ataque, defesa e primeiros duelos, cada um com a tendência por semana e de quantos saiu. */
export function Numeros({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { atk, def, duelos, semanas } = contas;
  return (
    <div className="g-kpis">
      <CartaoNumero cor="atk" icone={<IconeAtaque />} titulo={t(I.winrateAtaque)} valor={<Grande valor={atk.valor} />} tendencia={tendencia(semanas, 'atk')} rotuloDaTendencia={t(I.tendencia)} rodape={t(I.deRounds, { w: atk.w, n: atk.n })} />
      <CartaoNumero cor="def" icone={<IconeDefesa />} titulo={t(I.winrateDefesa)} valor={<Grande valor={def.valor} />} tendencia={tendencia(semanas, 'def')} rotuloDaTendencia={t(I.tendencia)} rodape={t(I.deRounds, { w: def.w, n: def.n })} />
      <CartaoNumero cor="duelo" icone={<IconeAlvo />} titulo={t(I.duelosGanhos)} valor={<Grande valor={duelos.valor} />} tendencia={tendencia(semanas, 'duelos')} rotuloDaTendencia={t(I.tendencia)} rodape={t(I.deDuelos, { w: duelos.w, n: duelos.n })} />
    </div>
  );
}
