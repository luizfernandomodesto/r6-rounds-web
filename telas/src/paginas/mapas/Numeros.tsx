import { CartaoNumero } from '../../componentes/CartaoNumero';
import { TituloExplicado } from '../../componentes/TituloExplicado';
import { IconeAlvo, IconeAtaque, IconeDefesa } from '../../componentes/Icones';
import { useT } from '../../nucleo/lingua';
import { conversao as C } from '../../textos/conversao';
import { inicio as I } from '../../textos/inicio';
import type { PontoNoTempo } from '../inicio/contas';
import { Grande } from '../inicio/Grande';
import type { ContasDosMapas } from './contas';

const tendencia = (pontos: readonly PontoNoTempo[], qual: 'atk' | 'def' | 'duelos') => pontos.filter((s) => s[qual].n > 0).map((s) => s[qual].valor);

/** Ataque, defesa e primeiros duelos, cada um com a tendência no tempo e de quantos saiu. */
export function Numeros({ contas }: { contas: ContasDosMapas }) {
  const t = useT();
  const { atk, def, duelos, noTempo, porDia } = contas;
  const rotulo = t(porDia ? I.tendenciaPorDia : I.tendenciaPorSemana);
  return (
    <div className="g-kpis">
      <CartaoNumero cor="atk" icone={<IconeAtaque />} titulo={t(I.winrateAtaque)} valor={<Grande valor={atk.valor} />} tendencia={tendencia(noTempo, 'atk')} rotuloDaTendencia={rotulo} rodape={t(I.deRounds, { w: atk.w, n: atk.n })} />
      <CartaoNumero cor="def" icone={<IconeDefesa />} titulo={t(I.winrateDefesa)} valor={<Grande valor={def.valor} />} tendencia={tendencia(noTempo, 'def')} rotuloDaTendencia={rotulo} rodape={t(I.deRounds, { w: def.w, n: def.n })} />
      <CartaoNumero cor="duelo" icone={<IconeAlvo />} titulo={<TituloExplicado qual="opk" />} valor={<Grande valor={duelos.valor} />} tendencia={tendencia(noTempo, 'duelos')} rotuloDaTendencia={rotulo} rodape={t(C.deDuelos, { w: duelos.w, n: duelos.n })} />
    </div>
  );
}
