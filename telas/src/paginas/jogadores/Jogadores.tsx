import { useEffect, useMemo, useRef, useState } from 'react';
import { roundsDaAnalise } from '../../../../shared/painel/src/analises/index.ts';
import { adversariosDoPeriodo, formatarDia, painelIndividualStats } from '../../../../shared/painel/src/index.ts';
import { AvatarDoJogador } from '../../componentes/Avatar';
import { Cabeca } from '../../componentes/Cabeca';
import { Dobra } from '../../componentes/Dobra';
import { Vazio } from '../../componentes/Estados';
import { Filtros } from '../../componentes/Filtros';
import { IconePessoa } from '../../componentes/Icones';
import { Operadores } from '../../componentes/Operadores';
import { Seg } from '../../componentes/Seg';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom, paraAsContas } from '../../nucleo/filtros';
import { guardar, lerGuardado } from '../../nucleo/guardado';
import { useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { useEu } from '../../nucleo/sessao';
import { useFiltroDaPagina, useFiltrosComuns } from '../../nucleo/useFiltros';
import { usePool } from '../../nucleo/usePool';
import { inicio as I } from '../../textos/inicio';
import { jogadores as T } from '../../textos/jogadores';
import { operadores as O } from '../../textos/operadores';
import { EnvioParado, Rodape, Selo } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { Aberturas } from './Aberturas';
import { Comparado } from './Comparado';
import { type ContasDoJogador, contasDoJogador, escolherJogador, type LadoDaTela, lerLado } from './contas';
import { Ganhos } from './Ganhos';
import { HeroiDoJogador } from './Heroi';
import { MapaDeDuelos } from './MapaDeDuelos';
import { PorMapa } from './PorMapa';
import { Relogio } from './Relogio';
import { Situacao } from './Situacao';
import { Tempo } from './Tempo';
import type { JogoEscolhido } from './jogo';
import { Todos } from './Todos';
import { UltimoVivo } from './UltimoVivo';

const LEMBRADO = 'jogador';

/** Um jogador por vez: como ele está, contra a média do time. */
export function Jogadores({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { busca } = useEndereco();
  const { pessoa } = useEu();
  const { filtros } = useFiltrosComuns();
  const { escolhidos } = usePool();
  const [pedido] = useFiltroDaPagina('jogador');
  const [ladoPedido, mudarLado] = useFiltroDaPagina('lado');
  const lado = lerLado(ladoPedido);
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const p = escolherJogador(dados, pedido, pessoa.jogador, lerGuardado(LEMBRADO));
  const painel = useMemo(() => painelIndividualStats(dados, filtro), [dados, filtro]);
  const contas = useMemo(() => (p === null ? null : contasDoJogador(dados, filtro, lado, p, painel)), [dados, filtro, lado, p, painel]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);
  // o período é o dos rounds do filtro, mesmo os ainda sem kills preenchidas
  const dias = useMemo(() => roundsDaAnalise(dados, filtro).flatMap((i) => dados.rounds[i]!.dia ?? []), [dados, filtro]);
  const seletor = useRef<HTMLElement>(null);

  // quem foi escolhido neste aparelho abre direto da próxima vez
  const escolhido = p !== null && pedido ? dados.jogadores[p]!.nome : '';
  useEffect(() => {
    if (escolhido) guardar(LEMBRADO, escolhido);
  }, [escolhido]);

  // no celular o seletor rola de lado: o jogador escolhido fica à vista
  useEffect(() => {
    const faixa = seletor.current;
    const atual = faixa?.querySelector<HTMLElement>('[aria-current]');
    if (faixa && atual) faixa.scrollLeft = atual.offsetLeft - (faixa.clientWidth - atual.offsetWidth) / 2;
  }, [p]);

  const operadores = contas ? [contas.perfil.operadorAtk, contas.perfil.operadorDef].flatMap((o) => (o ? [o.operador.toUpperCase()] : [])) : [];

  return (
    <>
      <Cabeca
        titulo={t(T.titulo)}
        sub={
          <>
            {dias.length > 0 && t(I.periodo, { inicio: formatarDia(Math.min(...dias)), fim: formatarDia(Math.max(...dias)) })} <Selo conferidaEm={conferidaEm} />
          </>
        }
        meio={
          <Seg<LadoDaTela>
            classe="lado-seg"
            rotulo={t(T.lado)}
            valor={lado}
            aoMudar={mudarLado}
            opcoes={[
              { valor: '', nome: t(T.todosOsLados) },
              { valor: 'atk', nome: t(I.ataque) },
              { valor: 'def', nome: t(I.defesa) },
            ]}
          />
        }
        lado={<Filtros adversarios={adversarios} />}
      />
      <EnvioParado conferidaEm={conferidaEm} />
      <nav className="seletor jogadores" aria-label={t(T.escolher)} ref={seletor}>
        {dados.jogadores.map((j, n) => (
          <Link key={j.nome} para={enderecoCom(CAMINHOS.jogadores, busca, { jogador: j.nome, lado, mapa: escolhidos.join(',') })} aria-current={n === p ? 'page' : undefined}>
            <AvatarDoJogador nome={j.nome} indice={n} tamanho="mini" />
            <span>{j.nome}</span>
          </Link>
        ))}
      </nav>
      {!contas ? (
        <Vazio titulo={t(T.semJogador)} />
      ) : (
        <div className="g-jogador" data-lado={lado || 'tudo'} key={`${contas.p}-${lado}`}>
          <HeroiDoJogador contas={contas} />
          <Comparado contas={contas} />
          <TempoEDuelos contas={contas} key={busca} />
          <Dobra classe="g-ops" titulo={t(O.titulo)} icone={<IconePessoa />} resumo={operadores.join(', ') || t(O.semDados)}>
            <Operadores painel={contas.operadores} lado={lado} />
          </Dobra>
          <PorMapa contas={contas} />
          <Relogio contas={contas} />
          <Ganhos contas={contas} />
          <Situacao contas={contas} />
          <UltimoVivo contas={contas} />
        </div>
      )}
      <Todos painel={painel} lado={lado} />
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} />
    </>
  );
}

/** O gráfico, os primeiros duelos e o mapa de duelos; a partida tocada no gráfico filtra o mapa. */
function TempoEDuelos({ contas }: { contas: ContasDoJogador }) {
  const [jogo, setJogo] = useState<JogoEscolhido | null>(null);
  return (
    <>
      <Tempo contas={contas} escolhido={jogo} aoEscolher={setJogo} />
      <Aberturas contas={contas} />
      <MapaDeDuelos contas={contas} jogo={jogo} aoLimparJogo={() => setJogo(null)} />
    </>
  );
}
