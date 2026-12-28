import type { ReactNode } from 'react';
import { CartaoNumero } from '../../componentes/CartaoNumero';
import { IconeAlvo, IconeAtaque, IconeDefesa, IconePerdido } from '../../componentes/Icones';
import { TituloExplicado } from '../../componentes/TituloExplicado';
import { numero } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { jogadores as T } from '../../textos/jogadores';
import { Grande } from '../inicio/Grande';
import type { ContasDoJogador } from './contas';

const TENDENCIA = { 1: I.tendenciaPorDia, 7: I.tendenciaPorSemana, 28: T.tendenciaPor4Semanas } as const;

/** O Rating dele contra o do time, sem cor: a seta diz se é para cima ou para baixo, e em cima do laranja o verde e o vermelho não se leem. */
function ContraOTime({ valor, time }: { valor: number; time: number }) {
  const t = useT();
  const { lingua } = useLingua();
  const dif = Math.round((valor - time) * 100) / 100;
  if (dif === 0) return <span>= {t(T.contraOTime)}</span>;
  return (
    <span>
      <span aria-hidden="true">{dif > 0 ? '\u25b2' : '\u25bc'}</span>
      <span className="so-leitor">{dif > 0 ? '+' : '-'}</span> {numero(Math.abs(dif), 2, lingua)} {t(T.contraOTime)}
    </span>
  );
}

/**
 * Entre o cartão e o Rating By Map, empilhadas como os números da Home (pedido do analista): o winrate do time com o OPK e com o
 * OPD dele, e o Rating em cada lado. Com um lado escolhido no filtro, o outro continua no lugar, apagado, como os mapas não marcados.
 */
export function Tags({ contas }: { contas: ContasDoJogador }) {
  const t = useT();
  const { lingua } = useLingua();
  const { lado, noTempo, lados } = contas;
  const rotulo = t(TENDENCIA[noTempo.passo]);
  const doDuelo = (qual: 'comOpk' | 'comOpd', cor: 'duelo' | 'perda', icone: ReactNode) => {
    const { w, l } = contas.aberturas[qual];
    const n = w + l;
    return (
      <CartaoNumero
        cor={cor}
        icone={icone}
        titulo={<TituloExplicado qual={qual} />}
        valor={n ? <Grande valor={w / n} /> : '-'}
        tendencia={noTempo[qual]}
        rotuloDaTendencia={rotulo}
        rodape={n ? t(I.deRounds, { w, n }) : t(qual === 'comOpk' ? T.semOpk : T.semOpd)}
      />
    );
  };
  const doLado = (qual: 'atk' | 'def', icone: ReactNode, titulo: string) => {
    const { rating, time, tendencia } = lados[qual];
    return (
      <CartaoNumero
        cor={qual}
        icone={icone}
        titulo={titulo}
        valor={rating === null ? '-' : numero(rating, 2, lingua)}
        tendencia={tendencia}
        rotuloDaTendencia={rotulo}
        rodape={rating === null ? t(T.semRounds) : <ContraOTime valor={rating} time={time} />}
        apagado={lado !== '' && lado !== qual}
      />
    );
  };
  return (
    <div className="hm-cartoes jg-tags">
      {doDuelo('comOpk', 'duelo', <IconeAlvo />)}
      {doDuelo('comOpd', 'perda', <IconePerdido />)}
      {doLado('atk', <IconeAtaque />, t(T.ratingNoAtaque))}
      {doLado('def', <IconeDefesa />, t(T.ratingNaDefesa))}
    </div>
  );
}
