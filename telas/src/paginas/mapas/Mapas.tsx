import { useLayoutEffect, useMemo } from 'react';
import { adversariosDoPeriodo } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Dobra } from '../../componentes/Dobra';
import { useMapasEmPalavras } from '../../componentes/EscolhaDeMapas';
import { Vazio } from '../../componentes/Estados';
import { Filtros } from '../../componentes/Filtros';
import { Grade, type Molde } from '../../componentes/Grade';
import { IconeDefesa } from '../../componentes/Icones';
import { Operadores } from '../../componentes/Operadores';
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
import { useLinhaDosNaoContados } from '../inicio/naoContados';
import { Bans } from './Bans';
import { Bombs } from './Bombs';
import { type ContasDosMapas, contasDosMapas, mapaEscolhido } from './contas';
import { Heroi } from './Heroi';
import { NoTempo } from './NoTempo';
import { Numeros } from './Numeros';
import { Perdidos } from './Perdidos';
import { PorDuelo } from './PorDuelo';
import { Quem } from './Quem';
import { Ranking } from './Ranking';

/** O mesmo para um mapa e para vários. O `r` (os mapas por winrate) só existe com mais de um: sem ele, o gráfico ocupa a linha. */
const MOLDE: Molde = {
  larga: 'hhhhkkkkkkkk/hhhhbbbbbbbb/rrrrrggggggg/qqqqddddpppp/nnnnnnnnnnnn/oooooooooooo',
  media: 'hhhhhkkkkkkk/bbbbbbbbbbbb/gggggggggggg/rrrrrrrrrrrr/qqqqqqpppppp/dddddddddddd/nnnnnnnnnnnn/oooooooooooo',
};

/** Para a conta que não vê os bombs: o gráfico sobe para o lado da capa. Sem isso os três números esticavam até embaixo, vazios. */
const SEM_BOMBS: Molde = { ...MOLDE, larga: 'hhhhkkkkkkkk/hhhhgggggggg/rrrrrrrrrrrr/qqqqddddpppp/nnnnnnnnnnnn/oooooooooooo' };

/** O que muda de um mapa para vários: o endereço de cada quadrado na lista do que cada conta vê, e o nome do mapa em cada linha. */
interface PropsDosQuadros {
  contas: ContasDosMapas;
  /** O nome do mapa, ou dos mapas juntos ("Competitive Pool", "Bank, Border"). */
  nome: string;
  um: boolean;
  /** Os mapas marcados, do jeito que vão no endereço das outras telas. */
  mapa: string;
}

function Quadros({ contas, nome, um, mapa }: PropsDosQuadros) {
  const t = useT();
  const { busca } = useEndereco();
  const { ve } = useVisao();
  const q = um ? 'mapas' : 'geral';
  return (
    <Grade
      className="g-mapa"
      molde={ve(`${q}.bombs`) || !ve(`${q}.winrate`) ? MOLDE : SEM_BOMBS}
      quadros={[
        ['h', `${q}.winrate`, <div className="a-mhero"><Heroi contas={contas} nome={nome} um={um} /></div>],
        ['k', `${q}.numeros`, <Numeros contas={contas} />],
        ['b', `${q}.bombs`, <Bombs key={`b-${mapa}`} contas={contas} um={um} />],
        ['r', 'geral.ranking', um ? null : <Ranking contas={contas} />],
        ['g', `${q}.tempo`, <NoTempo contas={contas} />],
        ['q', `${q}.jogadores`, <Quem contas={contas} mapa={mapa} />],
        ['d', `${q}.duelos`, <PorDuelo porDuelo={contas.porDuelo} comMapas={!um} />],
        ['p', `${q}.perdidos`, <Perdidos contas={contas} todos={enderecoCom(CAMINHOS.rounds, busca, { mapa })} um={um} />],
        ['n', `${q}.bans`, <Bans contas={contas} />],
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
  const { abre } = useVisao();
  const { escolhidos } = usePool();
  const { filtros, limpar } = useFiltrosComuns();
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const um = abre(CAMINHOS.mapas) && (escolhidos.length === 1 || !abre(CAMINHOS.todosOsMapas));
  const { texto } = useMapasEmPalavras();
  const mapa = um ? mapaEscolhido(dados, filtro, escolhidos[0] ?? '') : escolhidos.join(',');
  // a tela de um mapa recebe também os outros (é deles que sai o mais jogado, quando o endereço não diz o mapa)
  const daTela = useMemo(() => (um ? soDosMapas(dados, (x) => x !== '' && x.toLowerCase() === mapa.toLowerCase()) : dados), [dados, um, mapa]);
  const contas = useMemo(() => contasDosMapas(daTela, filtro, um), [daTela, filtro, um]);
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
      <Cabeca
        titulo={t(T.titulo)}
        sub={<PeriodoEAtualizado dias={periodo ? [periodo.inicio, periodo.fim] : []} conferidaEm={conferidaEm} />}
        lado={<Filtros tela={t(T.titulo)} adversarios={adversarios} />}
      />
      <EnvioParado conferidaEm={conferidaEm} />
      {contas.resumo.scrims === 0 ? (
        <Vazio titulo={t(um && mapa ? T.semNoMapa : I.semNada)} acao={<Botao onClick={limpar}>{t(F.limpar)}</Botao>} />
      ) : (
        <Quadros contas={contas} nome={um ? mapa : texto} um={um} mapa={mapa} />
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={um ? [] : naoContados} />
    </>
  );
}
