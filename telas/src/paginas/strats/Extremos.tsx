/**
 * As melhores strats e as piores do filtro (de um mapa só ou de vários), com a winrate, os primeiros duelos e quantas vezes foram feitas.
 * Ataque e defesa nunca dividem um quadro: com os dois lados, ataque à esquerda e defesa à direita; com um lado só, melhores e piores lado a lado.
 * Tocar numa strat abre ela ali mesmo, com os jogadores e os rounds, como na lista.
 */
import { type ReactNode, useId, useState } from 'react';
import type { Dados, FiltroBase, Lado } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeAviso, IconeTrofeu } from '../../componentes/Icones';
import type { Ordem } from '../../componentes/ordem';
import { Tabela } from '../../componentes/Tabela';
import { useT } from '../../nucleo/lingua';
import { strats as T } from '../../textos/strats';
import { doLado, extremosDasStrats, type Strat } from './contas';
import { DetalheDaStrat } from './Detalhe';
import { useColunas } from './useColunas';

/** Quantas aparecem antes de "Show All": com quatro quadros, menos em cada um, para os quatro caberem na tela. */
const NO_TOPO = { um: 10, dois: 5 };

interface Comum {
  dados: Dados;
  filtro: FiltroBase;
  /** O mapa da página; sem ele, cada linha diz o seu. */
  mapa: string;
  /** A chave da strat aberta aqui. */
  aberta: string;
  /** Tocar numa strat; sem isto, ela não abre. */
  aoTocar: ((botao: HTMLElement, s: Strat) => void) | undefined;
  abrirRound: (para: string) => void;
}

interface PropsDaColuna extends Comum {
  tom: 'bom' | 'ruim';
  lado: Lado;
  noTopo: number;
  titulo: string;
  icone: ReactNode;
  strats: readonly Strat[];
  minimo: number;
}

function ColunaDeStrats({ tom, lado, noTopo, titulo, icone, strats, minimo, dados, filtro, mapa, aberta, aoTocar, abrirRound }: PropsDaColuna) {
  const t = useT();
  const id = useId();
  // de volta de um round, a strat aberta pode ser uma das que só aparecem em "Show All"
  const [tudo, setTudo] = useState(() => strats.findIndex((s) => s.chave === aberta) >= noTopo);
  const inicial: Ordem = { id: 'winrate', sentido: tom === 'bom' ? 'descending' : 'ascending' };
  const { nome, numeros } = useColunas({ mapa, aberta, aoTocar, sempreComCor: true });
  return (
    <section className={classes('cartao', 'extremo', 'do-lado', lado, tom)}>
      <div className="cab">
        <h2>
          {icone}
          {titulo}
        </h2>
        <span className="nota">{t(T.feitasPeloMenos, { n: minimo })}</span>
      </div>
      {strats.length === 0 ? (
        <p className="sem-grafico">{t(tom === 'bom' ? T.semMelhores : T.semPiores)}</p>
      ) : (
        <div id={id}>
          <Tabela
            rotulo={titulo}
            classe="mapas tab-strats tab-extremos"
            linhas={strats}
            chave={(s) => s.chave}
            inicial={inicial}
            colunas={[nome, ...numeros]}
            ate={tudo ? strats.length : noTopo}
            detalhe={(s) => (s.chave === aberta ? <DetalheDaStrat dados={dados} filtro={filtro} strat={s} meia abrir={abrirRound} /> : null)}
          />
        </div>
      )}
      {strats.length > noTopo && (
        <Botao aria-expanded={tudo} aria-controls={id} onClick={() => setTudo((v) => !v)}>
          {tudo ? t(T.soAsPrimeiras, { n: noTopo }) : t(T.verTodas, { n: strats.length })}
        </Botao>
      )}
    </section>
  );
}

interface Props extends Comum {
  strats: readonly Strat[];
  /** Os lados na tela, o ataque primeiro. */
  lados: readonly Lado[];
  /** O que a pessoa escolheu no filtro (0 = o site escolhe, para cada lado). */
  minimo: number;
}

export function Extremos({ strats, lados, minimo, ...resto }: Props) {
  const t = useT();
  const noTopo = lados.length > 1 ? NO_TOPO.dois : NO_TOPO.um;
  const dosLados = lados.map((lado) => ({ lado, e: extremosDasStrats(doLado(strats, lado), minimo) }));
  if (dosLados.every(({ e }) => !e.melhores.length && !e.piores.length)) return <p className="cartao sem-extremos">{t(T.semExtremos, { n: dosLados[0]!.e.minimo })}</p>;
  return (
    <div className={classes('g-extremos', lados.length > 1 && 'dois')}>
      {dosLados.map(({ lado, e }) => {
        const comum = { ...resto, lado, noTopo, minimo: e.minimo };
        return (
          <div key={lado} className="um-lado">
            <ColunaDeStrats {...comum} tom="bom" titulo={t(lado === 'atk' ? T.melhoresAtk : T.melhoresDef)} icone={<IconeTrofeu />} strats={e.melhores} />
            <ColunaDeStrats {...comum} tom="ruim" titulo={t(lado === 'atk' ? T.pioresAtk : T.pioresDef)} icone={<IconeAviso />} strats={e.piores} />
          </div>
        );
      })}
    </div>
  );
}
