import { useLayoutEffect, useMemo } from 'react';
import { adversariosDoPeriodo, type Dados } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Dobra } from '../../componentes/Dobra';
import { useMapasEmPalavras } from '../../componentes/EscolhaDeMapas';
import { Vazio } from '../../componentes/Estados';
import { Grade, type Molde, type QuadroDaGrade } from '../../componentes/Grade';
import { IconeDefesa } from '../../componentes/Icones';
import { Operadores } from '../../componentes/Operadores';
import { Topo } from '../../componentes/Topo';
import { CAMINHOS, semBarraNoFim } from '../../nucleo/destinos';
import { enderecoCom, paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { soDosMapas } from '../../nucleo/pool';
import { navegar, useEndereco } from '../../nucleo/rota';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { usePool } from '../../nucleo/usePool';
import { useVisao } from '../../nucleo/visao';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { EnvioParado, PeriodoEAtualizado, Rodape } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { type MapaNaLista, todosNaLista } from '../inicio/contas';
import { useLinhaDosNaoContados } from '../inicio/naoContados';
import { Bans } from './Bans';
import { Bombs } from './Bombs';
import { type ContasDosMapas, contasDosMapas, mapaEscolhido } from './contas';
import { Heroi } from './Heroi';
import { NoTempo } from './NoTempo';
import { Numeros } from './Numeros';
import { Perdidos } from './Perdidos';
import { PorDuelo } from './PorDuelo';
import { Ranking } from './Ranking';

/** O mesmo para um mapa e para vários: ao lado da capa, os cinco números e o ranking dos mapas; os bombs embaixo, na largura toda (pedido do analista). */
const MOLDE: Molde = {
  larga: 'hhhhkkkkkkkk/hhhhrrrrrrrr/bbbbbbbbbbbb/gggggggggggg/nnnnnnpppppp/oooooooooooo',
  media: 'hhhhhkkkkkkk/hhhhhrrrrrrr/bbbbbbbbbbbb/gggggggggggg/nnnnnnpppppp/oooooooooooo',
};

/** Para a conta que não vê o ranking: o gráfico sobe para o lado da capa. Sem isso os números esticavam até embaixo, vazios. */
const SEM_RANKING: Molde = {
  larga: 'hhhhkkkkkkkk/hhhhgggggggg/bbbbbbbbbbbb/nnnnnnpppppp/oooooooooooo',
  media: 'hhhhhkkkkkkk/hhhhhggggggg/bbbbbbbbbbbb/nnnnnnpppppp/oooooooooooo',
};

/** O que muda de um mapa para vários: o endereço de cada quadrado na lista do que cada conta vê, e o nome do mapa em cada linha. */
interface PropsDosQuadros {
  dados: Dados;
  contas: ContasDosMapas;
  /** Todos os mapas, também os que não estão marcados. */
  todos: readonly MapaNaLista[];
  /** O nome do mapa, ou dos mapas juntos ("Competitive Pool", "Bank, Border"). */
  nome: string;
  um: boolean;
  /** Os mapas marcados, do jeito que vão no endereço das outras telas. */
  mapa: string;
}

function Quadros({ dados, contas, todos, nome, um, mapa }: PropsDosQuadros) {
  const t = useT();
  const { busca } = useEndereco();
  const { ve } = useVisao();
  const q = um ? 'mapas' : 'geral';
  const temRanking = ve(`${q}.ranking`);
  // na ordem em que o Tab passa e em que o celular empilha: sem o ranking, o gráfico sobe
  const tempo: QuadroDaGrade = ['g', `${q}.tempo`, <NoTempo contas={contas} />];
  return (
    <Grade
      className="g-mapa"
      molde={temRanking ? MOLDE : SEM_RANKING}
      quadros={[
        ['h', `${q}.winrate`, <div className="a-mhero"><Heroi dados={dados} contas={contas} nome={nome} mapa={mapa} um={um} /></div>],
        [
          'k',
          [`${q}.numeros`, `${q}.duelos`],
          <div className="g-numeros">
            {ve(`${q}.numeros`) && <Numeros contas={contas} />}
            {ve(`${q}.duelos`) && <PorDuelo porDuelo={contas.porDuelo} />}
          </div>,
        ],
        ['r', `${q}.ranking`, <Ranking mapas={todos} marcados={mapa ? mapa.split(',') : []} de={q} />],
        ...(temRanking ? [] : [tempo]),
        ['b', `${q}.bombs`, <Bombs key={`b-${mapa}`} contas={contas} um={um} />],
        ...(temRanking ? [tempo] : []),
        ['n', `${q}.bans`, <Bans contas={contas} />],
        ['p', `${q}.perdidos`, <Perdidos contas={contas} todos={enderecoCom(CAMINHOS.rounds, busca, { mapa })} um={um} />],
        [
          'o',
          `${q}.operadores`,
          <Dobra classe="g-ops" titulo={t(T.operadores)} resumo={`${t(I.ataque)} / ${t(I.defesa)}`} icone={<IconeDefesa />}>
            <Operadores key={mapa} painel={contas.operadores} />
          </Dobra>,
        ],
      ]}
    />
  );
}

/**
 * Maps, em que o filtro de mapas diz o que se vê: um mapa, ou todos (ou vários marcados) juntos. Os quadrados são os mesmos, no mesmo
 * lugar: a visão geral é a soma das telas de cada mapa. Cada uma tem o seu endereço (o administrador esconde uma sem a outra), e um
 * endereço que não combina com os mapas dele é corrigido. O alto não muda: a lista de mapas continua aberta enquanto a pessoa marca.
 */
export function Mapas({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { caminho, busca } = useEndereco();
  const { abre, ve } = useVisao();
  const { escolhidos } = usePool();
  const { filtros, limpar } = useFiltrosComuns();
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const um = abre(CAMINHOS.mapas) && (escolhidos.length === 1 || !abre(CAMINHOS.todosOsMapas));
  const { texto } = useMapasEmPalavras();
  const mapa = um ? mapaEscolhido(dados, filtro, escolhidos[0] ?? '') : escolhidos.join(',');
  // a tela recebe também os mapas que não estão marcados: a lista por winrate e a de adversários são de todos, e o resto só dos marcados
  const daTela = useMemo(() => {
    if (!um && !mapa) return dados;
    const marcados = mapa.toLowerCase().split(',');
    return soDosMapas(dados, (x) => x !== '' && marcados.includes(x.toLowerCase()));
  }, [dados, um, mapa]);
  const contas = useMemo(() => contasDosMapas(daTela, filtro, um), [daTela, filtro, um]);
  const todos = useMemo(() => todosNaLista(dados, filtro), [dados, filtro]);
  const naoContados = useLinhaDosNaoContados(contas);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);

  const lugar = um ? CAMINHOS.mapas : CAMINHOS.todosOsMapas;
  const certo = um && mapa && escolhidos.length !== 1 ? enderecoCom(lugar, busca, { mapa }) : lugar + busca;
  const errado = semBarraNoFim(caminho) !== lugar || certo !== lugar + busca;
  useLayoutEffect(() => {
    if (errado) navegar(certo, { trocar: true });
  }, [errado, certo]);

  const { periodo } = contas;
  return (
    <>
      <Topo tela={t(T.titulo)} sub={<PeriodoEAtualizado dias={periodo ? [periodo.inicio, periodo.fim] : []} conferidaEm={conferidaEm} />} adversarios={adversarios} />
      <EnvioParado conferidaEm={conferidaEm} />
      {contas.resumo.scrims === 0 ? (
        <div className="g-sem">
          <Vazio titulo={t(um && mapa ? T.semNoMapa : I.semNada)} acao={<Botao onClick={() => limpar()}>{t(F.limpar)}</Botao>} />
          {/* o mapa marcado não tem scrim no filtro, mas outro tem: a lista continua, para trocar de mapa dali. Na que junta os mapas, scrim só com placar, como no aviso */}
          {ve(um ? 'mapas.ranking' : 'geral.ranking') && todos.some((m) => (um ? m.scrims : m.vitorias + m.empates + m.derrotas) > 0) && <Ranking mapas={todos} marcados={mapa ? mapa.split(',') : []} de={um ? 'mapas' : 'geral'} />}
        </div>
      ) : (
        <Quadros dados={dados} contas={contas} todos={todos} nome={um ? mapa : texto} um={um} mapa={mapa} />
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={um ? [] : naoContados} />
    </>
  );
}
