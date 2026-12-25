import { conversaoDeOpk } from '../../../../shared/painel/src/index.ts';
import { CartaoNumero } from '../../componentes/CartaoNumero';
import { TituloExplicado } from '../../componentes/TituloExplicado';
import { IconeAlvo, IconeAtaque, IconeDefesa } from '../../componentes/Icones';
import { useT } from '../../nucleo/lingua';
import { conversao as C } from '../../textos/conversao';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { Grande } from '../inicio/Grande';
import type { ContasDoMapa } from './contas';

/** Ataque, defesa e primeiros duelos no mapa, com a linha treino a treino. */
export function NumerosDoMapa({ contas }: { contas: ContasDoMapa }) {
  const t = useT();
  const { linha, serie } = contas;
  const porTreino = (qual: 'atk' | 'def' | 'duelos') => serie.flatMap((p) => (p[qual] && p[qual].n > 0 ? [p[qual].w / p[qual].n] : []));
  const { opk, opd } = linha.duelos.geral;
  return (
    <div className="g-kpis">
      <CartaoNumero cor="atk" icone={<IconeAtaque />} titulo={t(I.winrateAtaque)} valor={<Grande valor={linha.atk.winPct} />} tendencia={porTreino('atk')} rotuloDaTendencia={t(T.porTreino)} rodape={t(I.deRounds, { w: linha.atk.w, n: linha.atk.w + linha.atk.l })} />
      <CartaoNumero cor="def" icone={<IconeDefesa />} titulo={t(I.winrateDefesa)} valor={<Grande valor={linha.def.winPct} />} tendencia={porTreino('def')} rotuloDaTendencia={t(T.porTreino)} rodape={t(I.deRounds, { w: linha.def.w, n: linha.def.w + linha.def.l })} />
      <CartaoNumero cor="duelo" icone={<IconeAlvo />} titulo={<TituloExplicado qual="opk" />} valor={<Grande valor={conversaoDeOpk(linha.duelos.geral) ?? 0} />} tendencia={porTreino('duelos')} rotuloDaTendencia={t(T.porTreino)} rodape={t(C.deDuelos, { w: opk, n: opk + opd })} />
    </div>
  );
}
