import { useEffect, useMemo, useRef, useState } from 'react';
import { painelAberturas, painelOperadores, painelUltimoVivo, roundsDaAnalise } from '../../../../shared/painel/src/analises/index.ts';
import { adversariosDoPeriodo, type Dados, type FiltroBase, painelIndividualStats, type PainelIndividualStats } from '../../../../shared/painel/src/index.ts';
import { AvatarDoJogador } from '../../componentes/Avatar';
import { Ditos } from '../../componentes/Ditos';
import { Dobra } from '../../componentes/Dobra';
import { Vazio } from '../../componentes/Estados';
import { Grade, type Molde } from '../../componentes/Grade';
import { IconePessoa } from '../../componentes/Icones';
import { coresDosJogadores } from '../../componentes/jogadores';
import { LogoDa100T } from '../../componentes/Marca';
import { LogoDoOperador } from '../../componentes/Operador';
import { Operadores } from '../../componentes/Operadores';
import { Topo } from '../../componentes/Topo';
import { CAMINHOS, TODOS_OS_JOGADORES } from '../../nucleo/destinos';
import { enderecoCom, paraAsContas, semNome } from '../../nucleo/filtros';
import { guardar, lerGuardado } from '../../nucleo/guardado';
import { useT } from '../../nucleo/lingua';
import { soDosMarcados } from '../../nucleo/pool';
import { Link, useEndereco } from '../../nucleo/rota';
import { useEu } from '../../nucleo/sessao';
import { useFiltroDeLado } from '../../nucleo/useFiltroDeLado';
import { useFiltroDaPagina, useFiltrosComuns } from '../../nucleo/useFiltros';
import { usePool } from '../../nucleo/usePool';
import { DE_UM_JOGADOR, DO_TIME, PIZZAS, useVisao } from '../../nucleo/visao';
import { jogadores as T } from '../../textos/jogadores';
import { operadores as O } from '../../textos/operadores';
import { EnvioParado, PeriodoEAtualizado, Rodape } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { Comparado } from './Comparado';
import { contasDoJogador, escolherJogador, type LadoDaTela, mapasDoJogador } from './contas';
import { Ganhos } from './Ganhos';
import { HeroiDoJogador } from './Heroi';
import { MapaDeDuelos } from './MapaDeDuelos';
import { Pizzas } from './Pizzas';
import { PorMapa } from './PorMapa';
import { Relogio } from './Relogio';
import { Situacao } from './Situacao';
import { Tags } from './Tags';
import { Tempo } from './Tempo';
import type { JogoEscolhido } from './jogo';
import { Todos } from './Todos';
import { UltimoVivo } from './UltimoVivo';

const LEMBRADO = 'jogador';

/** Como a ordem do Rating por mapa se chama no endereço. */
const ORDEM_DOS_MAPAS = 'ordm';

const MOLDE: Molde = {
  larga: 'hhhhhhkkmmmm/tttttttrrrrr/dddddddddddd/oooooooooooo/ccccwwwwssss',
  media: 'hhhhhhhhhhhh/kkkkkkkkkkkk/mmmmmmrrrrrr/tttttttttttt/dddddddddddd/oooooooooooo/cccccccccccc/wwwwwwssssss',
};

/** "All": o que é do time todo, com os cinco lado a lado. Fica aqui, e não repetido na tela de cada jogador. */
function DoTime({ dados, filtro, lado, painel }: { dados: Dados; filtro: FiltroBase; lado: LadoDaTela; painel: PainelIndividualStats }) {
  const { ve, recebe } = useVisao();
  const comOperadores = recebe('rounds.operadores');
  const rounds = useMemo(() => painelAberturas(dados, { ...filtro, lado }).geral, [dados, filtro, lado]);
  const ultimo = useMemo(() => painelUltimoVivo(dados, { ...filtro, lado }), [dados, filtro, lado]);
  const operadores = useMemo(() => (comOperadores ? dados.jogadores.map((j) => painelOperadores(dados, filtro, j.nome)) : null), [dados, filtro, comOperadores]);
  return (
    <div className="g-time">
      {ve('jogadores.todos') && <Todos painel={painel} rounds={rounds} lado={lado} operadores={operadores} />}
      {PIZZAS.some(ve) && <Pizzas painel={painel} lado={lado} />}
      {ve('jogadores.ultimoVivo') && <UltimoVivo painel={ultimo} lado={lado} />}
    </div>
  );
}

/** Um jogador por vez (como ele está, contra a média do time) ou, em "All", os cinco lado a lado. */
export function Jogadores({ dados: deTodosOsMapas, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { busca } = useEndereco();
  // a ordem do Rating por mapa acompanha de um jogador para o outro e não mexe no resto da tela: `recorte` é o endereço sem ela
  const [ordem, mudarOrdem] = useFiltroDaPagina(ORDEM_DOS_MAPAS);
  const recorte = useMemo(() => semNome(busca, ORDEM_DOS_MAPAS), [busca]);
  const { pessoa } = useEu();
  const { filtros } = useFiltrosComuns();
  const { escolhidos } = usePool();
  // a tela recebe também os mapas que não estão marcados: o Rating por mapa é de todos, e o resto só dos marcados
  const dados = useMemo(() => soDosMarcados(deTodosOsMapas, escolhidos), [deTodosOsMapas, escolhidos]);
  const [pedido] = useFiltroDaPagina('jogador');
  const { lado, extra: extraDoLado } = useFiltroDeLado();
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const { ve } = useVisao();
  const deUm = DE_UM_JOGADOR.some(ve);
  const temTodos = DO_TIME.some(ve);
  // conta que só vê os quadrados do time: não há jogador para escolher
  const quem = deUm ? escolherJogador(dados, pedido, pessoa.jogador, lerGuardado(LEMBRADO), temTodos) : TODOS_OS_JOGADORES;
  const p = quem === TODOS_OS_JOGADORES ? null : quem;
  const painel = useMemo(() => painelIndividualStats(dados, filtro), [dados, filtro]);
  const contas = useMemo(() => (p === null ? null : contasDoJogador(dados, filtro, lado, p, painel)), [dados, filtro, lado, p, painel]);
  const mapas = useMemo(() => (p === null ? [] : mapasDoJogador(deTodosOsMapas, filtro, p, dados === deTodosOsMapas ? painel : undefined)), [deTodosOsMapas, dados, filtro, p, painel]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);
  // o período é o dos rounds do filtro, mesmo os ainda sem kills preenchidas
  const dias = useMemo(() => roundsDaAnalise(dados, filtro).flatMap((i) => dados.rounds[i]!.dia ?? []), [dados, filtro]);
  const cores = coresDosJogadores(dados.jogadores.map((j) => j.nome));
  const seletor = useRef<HTMLElement>(null);
  // a partida tocada no gráfico filtra o mapa de duelos; mudou o jogador ou um filtro, ela sai
  const [tocada, setTocada] = useState<{ recorte: string; jogo: JogoEscolhido } | null>(null);
  const jogo = tocada?.recorte === recorte ? tocada.jogo : null;

  // quem foi escolhido neste aparelho abre direto da próxima vez
  const escolhido = pedido && deUm && quem !== null ? (p === null ? TODOS_OS_JOGADORES : dados.jogadores[p]!.nome) : '';
  useEffect(() => {
    if (escolhido) guardar(LEMBRADO, escolhido);
  }, [escolhido]);

  // no celular o seletor rola de lado: o jogador escolhido fica à vista
  useEffect(() => {
    const faixa = seletor.current;
    const atual = faixa?.querySelector<HTMLElement>('[aria-current]');
    if (faixa && atual) faixa.scrollLeft = atual.offsetLeft - (faixa.clientWidth - atual.offsetWidth) / 2;
  }, [quem]);

  // na faixa que acompanha a rolagem: quem está na tela, que se escolhe no alto
  const escolhas = p !== null ? [{ texto: dados.jogadores[p]!.nome, imagem: <AvatarDoJogador nome={dados.jogadores[p]!.nome} indice={p} tamanho="mini" /> }] : deUm && temTodos ? [{ texto: t(T.todos) }] : [];
  const operadores = contas ? ([['atk', contas.perfil.operadorAtk], ['def', contas.perfil.operadorDef]] as const).flatMap(([l, o]) => (o ? [{ texto: o.operador.toUpperCase(), imagem: <LogoDoOperador operador={o.operador} lado={l} /> }] : [])) : [];

  return (
    <>
      <Topo tela={t(T.titulo)} sub={<PeriodoEAtualizado dias={dias} conferidaEm={conferidaEm} />} adversarios={adversarios} escolhas={escolhas} extras={[extraDoLado]} />
      <EnvioParado conferidaEm={conferidaEm} />
      {deUm && (
        <nav className="seletor jogadores" aria-label={t(T.escolher)} ref={seletor}>
          {temTodos && (
            <Link para={enderecoCom(CAMINHOS.jogadores, busca, { jogador: TODOS_OS_JOGADORES, lado, mapa: escolhidos.join(','), [ORDEM_DOS_MAPAS]: ordem })} aria-current={quem === TODOS_OS_JOGADORES ? 'page' : undefined}>
              <LogoDa100T noBloco={quem === TODOS_OS_JOGADORES} />
              <span>{t(T.todos)}</span>
            </Link>
          )}
          {dados.jogadores.map((j, n) => (
            <Link key={j.nome} className={cores[n]} para={enderecoCom(CAMINHOS.jogadores, busca, { jogador: j.nome, lado, mapa: escolhidos.join(','), [ORDEM_DOS_MAPAS]: ordem })} aria-current={n === p ? 'page' : undefined}>
              <AvatarDoJogador nome={j.nome} indice={n} tamanho="mini" />
              <span>{j.nome}</span>
            </Link>
          ))}
        </nav>
      )}
      {quem === TODOS_OS_JOGADORES && temTodos ? (
        <DoTime dados={dados} filtro={filtro} lado={lado} painel={painel} />
      ) : !contas ? (
        <Vazio titulo={t(T.semJogador)} />
      ) : (
        <Grade
          className="g-jogador"
          data-lado={lado || 'tudo'}
          key={`${contas.p}-${lado}`}
          molde={MOLDE}
          quadros={[
            ['h', 'jogadores.resumo', <HeroiDoJogador contas={contas} cor={cores[contas.p]!} />],
            ['k', 'jogadores.tags', <Tags contas={contas} />],
            ['m', 'jogadores.porMapa', <PorMapa mapas={mapas} marcados={escolhidos} lado={lado} pedida={ordem} aoOrdenar={mudarOrdem} />],
            ['t', 'jogadores.tempo', <Tempo key={recorte} contas={contas} escolhido={jogo} aoEscolher={ve('jogadores.mapaDeDuelos') ? (j) => setTocada({ recorte, jogo: j }) : undefined} />],
            ['r', 'jogadores.comparado', <Comparado contas={contas} />],
            ['d', 'jogadores.mapaDeDuelos', <MapaDeDuelos key={recorte} contas={contas} jogo={jogo} aoLimparJogo={() => setTocada(null)} />],
            [
              'o',
              'jogadores.operadores',
              <Dobra classe="g-ops" titulo={t(O.titulo)} icone={<IconePessoa />} resumo={operadores.length ? <Ditos lista={operadores} /> : t(O.semDados)}>
                <Operadores painel={contas.operadores} lado={lado} />
              </Dobra>,
            ],
            ['c', 'jogadores.relogio', <Relogio contas={contas} />],
            ['w', 'jogadores.ganhos', <Ganhos contas={contas} />],
            ['s', 'jogadores.situacao', <Situacao contas={contas} />],
          ]}
        />
      )}
      <Rodape conferidaEm={conferidaEm} />
    </>
  );
}
