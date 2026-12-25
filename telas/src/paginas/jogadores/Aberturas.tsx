import type { ReactNode } from 'react';
import { Trilho } from '../../componentes/Barras';
import { TituloExplicado } from '../../componentes/TituloExplicado';
import { Dobra } from '../../componentes/Dobra';
import { IconeAlvo } from '../../componentes/Icones';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { conversao as C } from '../../textos/conversao';
import { jogadores as T } from '../../textos/jogadores';
import { type ContasDoJogador, parteDe } from './contas';

/** Primeiros duelos: quantos, que parte dos do time e o que acontece com o round depois. */
export function Aberturas({ contas }: { contas: ContasDoJogador }) {
  const t = useT();
  const { lingua } = useLingua();
  const meu = contas.aberturas;
  const { opk, opd } = contas.linha;
  const taxa = (rotulo: ReactNode, w: number, n: number, cor: 'bom' | 'ruim') => (
    <li>
      <span className="bt-rot">
        {rotulo}
        <small>{t(C.deRounds, { w, n })}</small>
      </span>
      <b>{n ? porCento(w / n, 0, lingua) : t(T.nenhum)}</b>
      <Trilho valor={parteDe(w, n)} cor={cor} />
    </li>
  );
  return (
    <Dobra classe="g-prim" titulo={t(T.aberturas)} icone={<IconeAlvo />} resumo={t(T.ganhosEPerdidos, { w: opk, l: opd })}>
      <div className="pd-dois">
        <div className="bom">
          <span>{t(T.primeirasKills)}</span>
          <b>{opk}</b>
          <small>{t(T.parteDoTime, { p: porCento(meu.parteDosOpk, 0, lingua) })}</small>
        </div>
        <div className="ruim">
          <span>{t(T.primeirasMortes)}</span>
          <b>{opd}</b>
          <small>{t(T.parteDoTime, { p: porCento(meu.parteDosOpd, 0, lingua) })}</small>
        </div>
      </div>
      <ul className="taxas">
        {taxa(<TituloExplicado qual="round" />, meu.comOpk.w, meu.comOpk.w + meu.comOpk.l, 'bom')}
        {taxa(t(T.winrateComOpd), meu.comOpd.w, meu.comOpd.w + meu.comOpd.l, 'ruim')}
      </ul>
    </Dobra>
  );
}
