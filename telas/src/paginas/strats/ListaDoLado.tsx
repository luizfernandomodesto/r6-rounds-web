/** As strats de um lado: a tabela que ordena por qualquer coluna e abre cada strat. Ataque e defesa têm cada um a sua. */
import { bombCurto, type Dados, type FiltroBase, type Lado } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { escreverOrdem, lerOrdem } from '../../componentes/ordem';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { numero } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useFiltroDaPagina } from '../../nucleo/useFiltros';
import { useCabeKd, useNoCelular } from '../../nucleo/useTelaEstreita';
import { useVisao } from '../../nucleo/visao';
import { strats as T } from '../../textos/strats';
import type { Strat } from './contas';
import { DetalheDaStrat } from './Detalhe';
import { useColunas } from './useColunas';

const MAIS_FEITAS = { id: 'vezes', sentido: 'descending' } as const;

/** A ordem de cada tabela no endereço: ordenar uma não mexe na outra. */
const ORDEM = { atk: 'ord', def: 'ordd' } as const;

interface Props {
  dados: Dados;
  filtro: FiltroBase;
  lado: Lado;
  strats: readonly Strat[];
  /** O mapa da página; sem ele, cada linha diz o seu (a foto do mapa aparece sempre). */
  mapa: string;
  /** Os dois lados na tela: cada tabela tem meia largura, e o mapa e o bomb vão para baixo do nome. */
  meia: boolean;
  /** A chave da strat aberta. */
  aberta: string;
  /** Tocar numa strat; sem isto, ela não abre. */
  aoTocar: ((botao: HTMLElement, s: Strat) => void) | undefined;
  linhas: number;
  mais: () => void;
  abrirRound: (para: string) => void;
}

const semKd = (s: Strat): boolean => s.geral.kills + s.geral.mortes === 0;

export function ListaDoLado({ dados, filtro, lado, strats, mapa, meia, aberta, aoTocar, linhas, mais, abrirRound }: Props) {
  const t = useT();
  const { lingua } = useLingua();
  const { recebe } = useVisao();
  const [ordemPedida, mudarOrdem] = useFiltroDaPagina(ORDEM[lado]);
  const titulo = t(lado === 'atk' ? T.asDoAtk : T.asDaDef);

  // a coluna que não cabe não entra na tabela (nem na ordem): escondida pelo estilo, ela ainda tomaria a largura das outras
  const cabeKd = useCabeKd(meia ? 'doisLados' : 'umLado');
  const umLado = !useNoCelular() && !meia;
  // o K/D sai das kills, que não vão para quem não vê nenhum quadrado com elas
  const comKd = recebe('rounds.kills') && cabeKd;
  const { nome, numeros } = useColunas({ mapa, aberta, aoTocar });
  const colunas: Coluna<Strat>[] = [
    nome,
    ...(mapa || !umLado ? [] : [{ id: 'mapa', titulo: t(T.mapa), valor: (s: Strat) => s.mapa, celula: (s: Strat) => s.mapa, classe: 'c-txt c-mapa-da-strat', texto: true }]),
    ...(!umLado ? [] : [{ id: 'bomb', titulo: t(T.bomb), valor: (s: Strat) => bombCurto(s.bomb), celula: (s: Strat) => bombCurto(s.bomb) || t(T.semBomb), classe: 'c-txt c-bomb', texto: true }]),
    ...numeros.slice(0, -1),
    ...(comKd
      ? [{ id: 'kd', titulo: t(T.kd), valor: (s: Strat) => (semKd(s) ? null : s.geral.kd), celula: (s: Strat) => (semKd(s) ? '-' : numero(s.geral.kd, 2, lingua)), classe: 'c-kd' }]
      : []),
    ...numeros.slice(-1),
  ];

  return (
    <section className={classes('cartao', 'lista-do-lado', 'do-lado', lado)}>
      <div className="cab">
        <h3>{titulo}</h3>
        <span className="nota" role="status">
          {strats.length === 1 ? t(T.umaStrat) : t(T.nStrats, { n: strats.length })}
        </span>
      </div>
      {strats.length === 0 ? (
        <p className="sem-grafico">{t(T.nada)}</p>
      ) : (
        <Tabela
          rotulo={titulo}
          classe={classes('mapas', 'tab-strats', umLado ? 'tab-um-lado' : 'tab-meia', comKd && 'com-kd')}
          linhas={strats}
          chave={(s) => s.chave}
          inicial={MAIS_FEITAS}
          ordem={lerOrdem(ordemPedida, colunas.map((c) => c.id), MAIS_FEITAS)}
          aoOrdenar={(o) => mudarOrdem(escreverOrdem(o) === escreverOrdem(MAIS_FEITAS) ? '' : escreverOrdem(o))}
          colunas={colunas}
          ate={linhas}
          // a strat aberta aparece sempre: se está mais para baixo na lista, vem para o alto
          fixa={aberta}
          detalhe={(s) => (s.chave === aberta ? <DetalheDaStrat dados={dados} filtro={filtro} strat={s} abrir={abrirRound} /> : null)}
        />
      )}
      {strats.length > linhas && (
        <div className="pe-lista">
          <span>{t(T.mostrando, { a: linhas, b: strats.length })}</span>
          <Botao onClick={mais}>{t(T.mostrarMais)}</Botao>
        </div>
      )}
    </section>
  );
}
