import { useMemo } from 'react';
import type { Remessa } from '../../../../shared/contrato';
import { mexeEmGoals } from '../../../../shared/goals';
import type { Quadrado } from '../../../../shared/visao';
import { adversariosDoPeriodo, type Dados } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Vazio } from '../../componentes/Estados';
import { Grade } from '../../componentes/Grade';
import { Topo } from '../../componentes/Topo';
import { paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { useEu, useVeAvisos } from '../../nucleo/sessao';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { useNoCelular } from '../../nucleo/useTelaEstreita';
import { useVisao } from '../../nucleo/visao';
import { comum as C } from '../../textos/comum';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { EnvioParado, PeriodoEAtualizado, Rodape } from '../comuns/Atualizado';
import { diaDeHoje, goalsDoInicio } from '../goals/contas';
import { useGoals } from '../goals/useGoals';
import { Agenda } from './Agenda';
import { situacaoDaAgenda } from './agenda';
import { Cartoes } from './Cartoes';
import { contasDoInicio, moldeDoMeio } from './contas';
import { GoalsDoInicio } from './GoalsDoInicio';
import { MapRanking } from './MapRanking';
import { useLinhaDosNaoContados } from './naoContados';
import { NoTempo } from './NoTempo';
import { useAgenda } from './useAgenda';

export interface PaginaDeDados {
  dados: Dados;
  tabelas: Remessa['tabelas'];
  conferidaEm: number | null;
  /** Até que dia vai a agenda do time; null = não há. */
  agendaAte: string | null;
}

/** Os que saem dos scrims da planilha, com os filtros do alto. Os goals e a agenda não têm filtro. */
const DA_PLANILHA: readonly Quadrado[] = ['inicio.mapas', 'inicio.lados', 'inicio.tempo', 'inicio.opens'];

/**
 * A primeira tela: os números da Homepage da planilha (winrate de mapas e de cada lado, no tempo e por mapa, e os opens), os goals de
 * quem olha e o que o time tem marcado hoje.
 */
export function Inicio({ dados, conferidaEm, agendaAte }: PaginaDeDados) {
  const t = useT();
  const { ve } = useVisao();
  const { pessoa } = useEu();
  const veAvisos = useVeAvisos();
  const noCelular = useNoCelular();
  const { filtros, limpar } = useFiltrosComuns();
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const contas = useMemo(() => contasDoInicio(dados, filtro), [dados, filtro]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);
  const { periodo, totais } = contas;
  const naoContados = useLinhaDosNaoContados(contas);
  const daPlanilha = DA_PLANILHA.some(ve);
  const comNumeros = daPlanilha && totais.total > 0;

  const hoje = diaDeHoje();
  const comGoals = ve('inicio.goals');
  const { goals, erro: erroDosGoals, recarregar } = useGoals(comGoals);
  const deTodos = mexeEmGoals(pessoa.papel);
  const doQuadro = goals && goalsDoInicio(goals, deTodos ? null : (pessoa.jogador ?? ''), hoje);
  const poucos = doQuadro !== null && doQuadro.lista.length < 2;

  const agenda = useAgenda(ve('inicio.agenda'));
  const situacao = situacaoDaAgenda(agenda.resposta, agenda.erro !== null, hoje);
  // enquanto a agenda não foi ligada (ou parou faz tempo), só o administrador, que é quem resolve, vê o quadro; ou quem não tem mais nada na Home
  const existe = situacao === 'certa' || ((situacao === 'esperando' || situacao === 'erro') && agendaAte !== null && hoje <= agendaAte);
  const comAgenda = ve('inicio.agenda') && (veAvisos || existe || !(daPlanilha || comGoals));
  const comTempo = comNumeros && ve('inicio.tempo');

  const quadros = {
    tempo: ['t', 'inicio.tempo', comTempo && <NoTempo contas={contas} />],
    goals: [
      'g',
      'inicio.goals',
      comGoals && (
        <GoalsDoInicio
          lista={doQuadro?.lista ?? null}
          atrasados={doQuadro?.atrasados ?? 0}
          cabem={noCelular ? 3 : comTempo && comAgenda ? 5 : 4}
          deTodos={deTodos}
          deuErro={erroDosGoals !== null}
          hoje={hoje}
          indiceDe={(nome) => dados.jogadores.findIndex((j) => j.nome === nome)}
          aoTentar={recarregar}
        />
      ),
    ],
    agenda: ['a', 'inicio.agenda', comAgenda && <Agenda resposta={agenda.resposta} situacao={situacao} hoje={hoje} aoTentar={agenda.recarregar} />],
  } as const;
  const molde = moldeDoMeio({ tempo: comTempo, poucos });
  const sub = <PeriodoEAtualizado dias={periodo && daPlanilha ? [periodo.inicio, periodo.fim] : []} conferidaEm={conferidaEm} />;

  return (
    <>
      {daPlanilha ? <Topo tela={t(C.inicio)} sub={sub} adversarios={adversarios} /> : <Cabeca titulo={t(C.inicio)} sub={sub} />}
      <EnvioParado conferidaEm={conferidaEm} />
      <div className="g-home">
        {comNumeros && <Cartoes contas={contas} />}
        {daPlanilha && !comNumeros && <Vazio titulo={t(I.semNada)} acao={<Botao onClick={() => limpar()}>{t(F.limpar)}</Botao>} />}
        {/* no celular o dia e os goals vêm antes do gráfico, na tela e para o leitor de tela */}
        <Grade className="hm-meio" molde={{ larga: molde, media: molde }} quadros={noCelular ? [quadros.agenda, quadros.goals, quadros.tempo] : [quadros.tempo, quadros.goals, quadros.agenda]} />
        {comNumeros && <MapRanking contas={contas} />}
      </div>
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={daPlanilha ? naoContados : []} />
    </>
  );
}
