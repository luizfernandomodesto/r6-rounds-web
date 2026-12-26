/** O que as telas de Rounds têm em comum: os filtros da lista, o topo com "Rounds | Duels" e as peças da faixa. */
import { useMemo } from 'react';
import { adversariosDoPeriodo, bombCurto, type Dados, stratsDisponiveis } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Vazio } from '../../componentes/Estados';
import type { GrupoDeOpcoes } from '../../componentes/EscolhaDeVarios';
import type { FiltroExtra, FiltrosDaTela } from '../../componentes/Filtros';
import { IconeSeta } from '../../componentes/Icones';
import { estaMarcada, marcadasEm } from '../../componentes/marcadas';
import { Miniatura } from '../../componentes/Miniatura';
import { Topo } from '../../componentes/Topo';
import { CAMINHOS } from '../../nucleo/destinos';
import { paraAsContas } from '../../nucleo/filtros';
import { type ScrimEscolhido, scrimDoEndereco } from '../../nucleo/scrim';
import { useT } from '../../nucleo/lingua';
import { Link, navegar, useEndereco } from '../../nucleo/rota';
import { useFiltroDeLado } from '../../nucleo/useFiltroDeLado';
import { useFiltroDaPagina, useFiltrosComuns } from '../../nucleo/useFiltros';
import { usePool } from '../../nucleo/usePool';
import { useVisao } from '../../nucleo/visao';
import { filtros as F } from '../../textos/filtros';
import { rounds as T } from '../../textos/rounds';
import { PeriodoEAtualizado } from '../comuns/Atualizado';
import { type FiltroDeRoundsDaTela, mapasEBombsDosDados, resultadoDaTela, roundsDosBombs } from './contas';

/** Até quantos bombs de um mapa cabem no botão antes de "3 Bombsites". */
const NO_BOTAO = 2;

/**
 * O filtro de bombs (no endereço), com caixinhas: um ou mais. Os dados já vêm só com os mapas escolhidos; com um só, a lista é a dele,
 * e com mais de um os bombs ficam debaixo do nome de cada mapa.
 */
export function useFiltroDeBomb(dados: Dados): { bomb: string; mapa: string; extra: FiltroExtra } {
  const t = useT();
  const [bomb, mudarBomb] = useFiltroDaPagina('bomb');
  const mapas = useMemo(() => mapasEBombsDosDados(dados), [dados]);
  const { escolhidos } = usePool();
  const mapa = escolhidos.length === 1 ? escolhidos[0]! : '';
  const doMapa = (m: string) => (mapas.get(m) ?? []).map((b) => ({ valor: b, nome: bombCurto(b) }));
  const grupos: GrupoDeOpcoes[] = mapa
    ? [{ nome: '', opcoes: doMapa(mapa) }]
    : [...mapas.keys()].map((m) => ({ nome: m, imagem: <Miniatura mapa={m} tamanho="mini" />, opcoes: doMapa(m) })).filter((g) => g.opcoes.length > 0);
  const marcados = marcadasEm(bomb);
  // o que veio num link e não está na lista (os rounds sem bomb de uma strat) aparece nela enquanto estiver marcado, para dar para tirar
  const deFora = marcados.filter((b) => !grupos.some((g) => g.opcoes.some((o) => estaMarcada(o.valor, b))));
  if (deFora.length) grupos.unshift({ nome: '', opcoes: deFora.map((b) => ({ valor: b, nome: bombCurto(b) })) });
  const nomes = grupos.flatMap((g) => g.opcoes.filter((o) => estaMarcada(bomb, o.valor)).map((o) => (g.nome ? `${g.nome} / ${o.nome}` : o.nome)));
  const extra: FiltroExtra = {
    id: 'bomb',
    rotulo: t(T.bomb),
    valor: bomb,
    texto: !nomes.length ? t(T.todosOsBombs) : nomes.length > (mapa ? NO_BOTAO : 1) ? t(T.nBombs, { n: nomes.length }) : nomes.join(', '),
    todos: t(T.todosOsBombs),
    grupos,
    aoMudar: mudarBomb,
  };
  return { bomb, mapa, extra };
}

/** Onde se vê em que rounds cada strat foi feita. Quem não vê em nenhum lugar também não filtra por ela. */
const STRAT_POR_ROUND = ['rounds.lista', 'round.destaque', 'tabela.tracker', 'tabela.rounds', 'strats.rounds'] as const;

/** Os filtros de lado, resultado, bomb e strat (no endereço), com as opções que existem nos dados. O de mapas é o de todas as telas. */
export function useFiltrosDeRounds(dados: Dados, tela: 'rounds' | 'duelos' | 'tracker'): { valores: FiltroDeRoundsDaTela; extras: FiltroExtra[]; scrim: ScrimEscolhido | null } {
  const t = useT();
  const { lado, extra: extraDoLado } = useFiltroDeLado();
  const [resPedido, mudarRes] = useFiltroDaPagina('res');
  const { bomb, extra: extraDoBomb, mapa } = useFiltroDeBomb(dados);
  const [stratPedida, mudarStrat] = useFiltroDaPagina('strat');
  const [, mudarScrim] = useFiltroDaPagina('sd');
  const { recebe, ve } = useVisao();
  const { busca } = useEndereco();
  const scrim = useMemo(() => scrimDoEndereco(dados, busca), [dados, busca]);
  const res = resultadoDaTela(resPedido);
  // nos duelos o filtro daria os números de cada jogador na strat: é só para quem já os vê em Strats
  const comStrat = recebe('rounds.strat') && STRAT_POR_ROUND.some((item) => ve(item)) && (tela !== 'duelos' || ve('strats.jogadores'));
  const strats = useMemo(() => {
    if (!comStrat) return [];
    const nomes = stratsDisponiveis(roundsDosBombs(dados, bomb), { mapa, lado });
    if (tela === 'tracker') return nomes;
    // o que a planilha escreve no lugar da strat de um round fora do vídeo só existe no Round Tracker
    const feitas = new Set(dados.rounds.flatMap((r) => (r.situacao === 'normal' ? [r.strat.toLowerCase()] : [])));
    return nomes.filter((s) => feitas.has(s.toLowerCase()));
  }, [comStrat, tela, dados, mapa, lado, bomb]);
  const strat = comStrat && stratPedida ? (strats.find((s) => s.toLowerCase() === stratPedida.toLowerCase()) ?? stratPedida) : '';
  const extras: FiltroExtra[] = [extraDoLado, extraDoBomb];
  if (comStrat) {
    // a escolhida continua na lista mesmo que outro filtro a tenha deixado sem rounds: o seletor nunca diz "todas" com uma ligada
    const nomes = strat && !strats.includes(strat) ? [strat, ...strats] : strats;
    extras.push({ id: 'strat', rotulo: t(T.strat), valor: strat, opcoes: [{ valor: '', nome: t(T.todasAsStrats) }, ...nomes.map((s) => ({ valor: s, nome: s }))], aoMudar: mudarStrat });
  }
  extras.push({
    id: 'res',
    rotulo: t(T.resultado),
    valor: res,
    opcoes: [
      { valor: '', nome: t(T.qualquerResultado) },
      { valor: 'W', nome: t(T.vitoria) },
      { valor: 'L', nome: t(T.derrota) },
    ],
    aoMudar: mudarRes,
  });
  // o scrim escolhido aparece como mais um filtro, para dar para tirar; no fim, para não tirar os outros do lugar
  if (scrim) {
    extras.push({
      id: 'sd',
      rotulo: t(T.scrim),
      valor: scrim.dia,
      opcoes: [
        { valor: '', nome: t(T.todosOsScrims) },
        { valor: scrim.dia, nome: t(T.scrimEscolhido, { adv: scrim.adversario || '?', dia: scrim.quando }) },
      ],
      aoMudar: mudarScrim,
    });
  }
  return { valores: { mapa, lado, res, bomb, strat }, extras, scrim };
}

/** Os adversários do filtro: os que aparecem no período escolhido. */
export function useAdversarios(dados: Dados): readonly string[] {
  const { filtros } = useFiltrosComuns();
  return useMemo(() => adversariosDoPeriodo(dados, paraAsContas(filtros)), [dados, filtros]);
}

/** O período dos rounds da lista, a hora do envio, a troca entre rounds e duelos e os filtros. */
export function TopoDeRounds({
  dados,
  ativo,
  indices,
  conferidaEm,
  ...filtros
}: { dados: Dados; ativo: 'rounds' | 'duels'; indices: readonly number[]; conferidaEm: number | null } & Pick<FiltrosDaTela, 'extras' | 'principais'>) {
  const t = useT();
  const { busca } = useEndereco();
  const { ve } = useVisao();
  const adversarios = useAdversarios(dados);
  const dias = indices.flatMap((i) => {
    const { dia } = dados.rounds[i]!;
    return dia === null ? [] : [dia];
  });
  return (
    <Topo
      tela={t(ativo === 'rounds' ? T.titulo : T.duelos)}
      sub={<PeriodoEAtualizado dias={dias} conferidaEm={conferidaEm} />}
      adversarios={adversarios}
      {...filtros}
      troca={
        ve('rounds') &&
        ve('duelos') && (
          <div className="seg troca" role="group" aria-label={t(T.visao)}>
            <Link para={CAMINHOS.rounds + busca} aria-current={ativo === 'rounds' ? 'page' : undefined}>
              {t(T.titulo)}
            </Link>
            <Link para={CAMINHOS.duelos + busca} aria-current={ativo === 'duels' ? 'page' : undefined}>
              {t(T.duelos)}
            </Link>
          </div>
        )
      }
    />
  );
}

/** Nada com estes filtros. O botão tira todos de uma vez (os da tela e os de sempre). */
export function SemNada({ titulo }: { titulo: string }) {
  const t = useT();
  const { caminho } = useEndereco();
  // um endereço sem busca nenhuma: todos os filtros voltam ao padrão
  return <Vazio titulo={titulo} acao={<Botao onClick={() => navegar(caminho, { trocar: true })}>{t(F.limpar)}</Botao>} />;
}

export function LinkDaTabela() {
  const t = useT();
  const { busca } = useEndereco();
  const { ve } = useVisao();
  if (!ve('tabela')) return null;
  return (
    <p className="pe-tabela">
      <Link className="link" para={CAMINHOS.tabelaDeRounds + busca}>
        {t(T.tabelaCompleta)}
        <IconeSeta />
      </Link>
    </p>
  );
}
