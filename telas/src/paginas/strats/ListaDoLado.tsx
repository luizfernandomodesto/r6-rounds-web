/** As strats de um lado: a tabela que ordena por qualquer coluna e abre cada strat. Ataque e defesa têm cada um a sua. */
import { bombCurto, type Dados, type FiltroBase, type Lado } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeChevron } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { escreverOrdem, lerOrdem } from '../../componentes/ordem';
import { Par } from '../../componentes/Par';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { WinrateDaStrat } from '../../componentes/WinrateDaStrat';
import { numero } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useFiltroDaPagina } from '../../nucleo/useFiltros';
import { useVisao } from '../../nucleo/visao';
import { strats as T } from '../../textos/strats';
import type { Strat } from './contas';
import { DetalheDaStrat } from './Detalhe';

const MAIS_FEITAS = { id: 'vezes', sentido: 'descending' } as const;

/** A ordem de cada tabela no endereço: ordenar uma não mexe na outra. */
const ORDEM = { atk: 'ord', def: 'ordd' } as const;

interface Props {
  dados: Dados;
  filtro: FiltroBase;
  lado: Lado;
  strats: readonly Strat[];
  /** O mapa da página; sem ele, cada linha diz o seu. */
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

export function ListaDoLado({ dados, filtro, lado, strats, mapa, meia, aberta, aoTocar, linhas, mais, abrirRound }: Props) {
  const t = useT();
  const { lingua } = useLingua();
  const { ve } = useVisao();
  const [ordemPedida, mudarOrdem] = useFiltroDaPagina(ORDEM[lado]);
  const titulo = t(lado === 'atk' ? T.asDoAtk : T.asDaDef);

  const colunas: Coluna<Strat>[] = [
    {
      id: 'strat',
      titulo: t(T.strat),
      valor: (s) => s.strat,
      celula: (s) => {
        const id = aberta === s.chave ? 'strat-aberta' : undefined;
        const nome = (
          <>
            {!mapa && <Miniatura mapa={s.mapa} />}
            <span>
              <b>{s.strat}</b>
              <small>
                {!mapa && `${s.mapa}, `}
                {bombCurto(s.bomb) || t(T.semBomb)}
              </small>
            </span>
          </>
        );
        return aoTocar ? (
          <button type="button" className="strat-bt" id={id} aria-expanded={aberta === s.chave} onClick={(e) => aoTocar(e.currentTarget, s)}>
            {nome}
            <IconeChevron />
          </button>
        ) : (
          <span className="strat-bt linha-item" id={id} tabIndex={-1}>
            {nome}
          </span>
        );
      },
    },
    ...(mapa || meia ? [] : [{ id: 'mapa', titulo: t(T.mapa), valor: (s: Strat) => s.mapa, celula: (s: Strat) => s.mapa, classe: 'c-txt so-pc', texto: true }]),
    ...(meia ? [] : [{ id: 'bomb', titulo: t(T.bomb), valor: (s: Strat) => bombCurto(s.bomb), celula: (s: Strat) => bombCurto(s.bomb) || t(T.semBomb), classe: 'c-txt so-pc', texto: true }]),
    { id: 'vezes', titulo: t(T.vezes), valor: (s) => s.vezes, celula: (s) => s.vezes, classe: 'c-vezes' },
    { id: 'vd', titulo: t(T.ganhosEPerdidos), valor: (s) => s.w - s.l, celula: (s) => <Par ganhos={s.w} perdidos={s.l} />, classe: 'so-pc c-vd' },
    {
      id: 'winrate',
      titulo: t(T.winrate),
      // sem nenhum resultado, depois de todas
      valor: (s) => (s.w + s.l === 0 ? -1 : s.winPctDecididos),
      celula: (s) => <WinrateDaStrat s={s} />,
      classe: 'p',
    },
    // o K/D sai das kills de cada jogador: some junto com os números deles
    ...(ve('strats.jogadores')
      ? [{ id: 'kd', titulo: t(T.kd), valor: (s: Strat) => s.geral.kd, celula: (s: Strat) => (s.geral.kills + s.geral.mortes === 0 ? '-' : numero(s.geral.kd, 2, lingua)), classe: 'so-larga-strats c-kd' }]
      : []),
    { id: 'duelos', titulo: t(T.duelos), valor: (s) => s.geral.opk - s.geral.opd, celula: (s) => <Par ganhos={s.geral.opk} perdidos={s.geral.opd} />, classe: 'so-larga-strats' },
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
          classe={classes('mapas', 'tab-strats', meia && 'tab-meia')}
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
