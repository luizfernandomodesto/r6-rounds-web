import type { ReactNode } from 'react';
import type { LinhaIndividual, PainelIndividualStats } from '../../../../shared/painel/src/paineis/individualStats.ts';
import { coresDosJogadores } from '../../componentes/jogadores';
import { type ParteDaPizza, Pizza } from '../../componentes/Pizza';
import { useT } from '../../nucleo/lingua';
import { useVisao } from '../../nucleo/visao';
import { jogadores as T } from '../../textos/jogadores';
import type { Texto } from '../../textos/tipos';
import type { LadoDaTela } from './contas';
import { NomeDoJogador } from './NomeDoJogador';

/** Os primeiros duelos em pizzas: ganhos contra perdidos, e de quem são. Os números são os da tabela, nos mesmos filtros. */
export function Pizzas({ painel, lado }: { painel: PainelIndividualStats; lado: LadoDaTela }) {
  const t = useT();
  const { ve } = useVisao();
  const { jogadores } = painel.total[lado || 'geral'];
  const cores = coresDosJogadores(jogadores.map((l) => l.jogador));
  const soma = (f: (l: LinhaIndividual) => number) => jogadores.reduce((s, l) => s + f(l), 0);
  const quadro = (titulo: Texto, partes: ParteDaPizza[]): ReactNode => (
    <section className="cartao g-pizza">
      <div className="cab">
        <h2>{t(titulo)}</h2>
      </div>
      {partes.some((p) => p.v > 0) ? <Pizza partes={partes} rotulo={t(titulo)} /> : <p className="sem-grafico">{t(T.semPrimeirosDuelos)}</p>}
    </section>
  );
  const deCada = (f: (l: LinhaIndividual) => number): ParteDaPizza[] =>
    jogadores.map((l, indice) => ({ id: l.jogador, nome: l.jogador, v: f(l), cor: cores[indice]!, legenda: <NomeDoJogador nome={l.jogador} indice={indice} lado={lado} /> }));
  const doTime: ParteDaPizza[] = [
    { id: 'opk', nome: t(T.opk), v: soma((l) => l.opk), cor: 'bom' },
    { id: 'opd', nome: t(T.opd), v: soma((l) => l.opd), cor: 'ruim' },
  ];
  return (
    <div className="g-pizzas">
      {ve('jogadores.duelosDoTime') && quadro(T.opkXOpd, doTime)}
      {ve('jogadores.opkDeCada') && quadro(T.opkDeCada, deCada((l) => l.opk))}
      {ve('jogadores.opdDeCada') && quadro(T.opdDeCada, deCada((l) => l.opd))}
    </div>
  );
}
