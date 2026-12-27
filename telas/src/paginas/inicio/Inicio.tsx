import { useMemo } from 'react';
import type { Remessa } from '../../../../shared/contrato';
import { mexeEmGoals } from '../../../../shared/goals';
import type { Quadrado } from '../../../../shared/visao';
import type { Dados } from '../../../../shared/painel/src/index.ts';
import { Cabeca } from '../../componentes/Cabeca';
import { classes } from '../../componentes/classes';
import { Vazio } from '../../componentes/Estados';
import { paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { useEu, useVeAvisos } from '../../nucleo/sessao';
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
import { MapasATrabalhar, StratsATrabalhar } from './ATrabalhar';
import { mapasATrabalhar, stratsATrabalhar } from './aTrabalhar';
import { Cartoes } from './Cartoes';
import { contasDoInicio, FILTRO_DA_HOME } from './contas';
import { GoalsDoInicio } from './GoalsDoInicio';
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

/** Os quatro números do alto. */
const NUMEROS: readonly Quadrado[] = ['inicio.mapas', 'inicio.lados', 'inicio.opens'];
/** Os que saem dos scrims da planilha. Os goals e a agenda não têm período. */
const DA_PLANILHA: readonly Quadrado[] = [...NUMEROS, 'inicio.tempo', 'inicio.strats', 'inicio.fracos'];

/**
 * A primeira tela, no desenho do analista: os quatro números empilhados ao lado do gráfico e, embaixo, as strats e os mapas a trabalhar,
 * os goals de quem olha e o que o time tem marcado hoje. Sempre os últimos 30 dias, sem filtros: os que estiverem no endereço são os das
 * outras telas, e continuam lá.
 */
export function Inicio({ dados, conferidaEm, agendaAte }: PaginaDeDados) {
  const t = useT();
  const { ve } = useVisao();
  const { pessoa } = useEu();
  const veAvisos = useVeAvisos();
  const noCelular = useNoCelular();
  const hoje = diaDeHoje();
  // com a página aberta de um dia para o outro, os 30 dias andam junto
  const { contas, strats, mapas } = useMemo(() => {
    const agora = new Date(`${hoje}T12:00:00`);
    const filtro = paraAsContas(FILTRO_DA_HOME, agora);
    const contas = contasDoInicio(dados, filtro, agora);
    return { contas, strats: stratsATrabalhar(dados, filtro), mapas: mapasATrabalhar(dados, filtro, contas.mapas) };
  }, [dados, hoje]);
  const { periodo, totais } = contas;
  const naoContados = useLinhaDosNaoContados(contas);
  const daPlanilha = DA_PLANILHA.some(ve);
  const comScrims = daPlanilha && totais.total > 0;

  const comGoals = ve('inicio.goals');
  const { goals, erro: erroDosGoals, recarregar } = useGoals(comGoals);
  const deTodos = mexeEmGoals(pessoa.papel);
  const doQuadro = goals && goalsDoInicio(goals, deTodos ? null : (pessoa.jogador ?? ''), hoje);

  const agenda = useAgenda(ve('inicio.agenda'));
  const situacao = situacaoDaAgenda(agenda.resposta, agenda.erro !== null, hoje);
  // enquanto a agenda não foi ligada (ou parou faz tempo), só o administrador, que é quem resolve, vê o quadro; ou quem não tem mais nada na Home
  const existe = situacao === 'certa' || ((situacao === 'esperando' || situacao === 'erro') && agendaAte !== null && hoje <= agendaAte);
  const comAgenda = ve('inicio.agenda') && (veAvisos || existe || !(daPlanilha || comGoals));

  const quadroDoTempo = comScrims && ve('inicio.tempo') && <NoTempo key="tempo" contas={contas} />;
  const alto = comScrims && NUMEROS.some(ve) && <Cartoes key="numeros" contas={contas} />;
  const aTrabalhar = [
    comScrims && ve('inicio.strats') && <StratsATrabalhar key="strats" strats={strats} />,
    comScrims && ve('inicio.fracos') && <MapasATrabalhar key="mapas" mapas={mapas} />,
  ].filter(Boolean);
  const quadroDosGoals = comGoals && (
    <GoalsDoInicio
      key="goals"
      lista={doQuadro?.lista ?? null}
      atrasados={doQuadro?.atrasados ?? 0}
      cabem={noCelular ? 3 : 4}
      deTodos={deTodos}
      deuErro={erroDosGoals !== null}
      hoje={hoje}
      indiceDe={(nome) => dados.jogadores.findIndex((j) => j.nome === nome)}
      aoTentar={recarregar}
    />
  );
  const quadroDaAgenda = comAgenda && <Agenda key="agenda" resposta={agenda.resposta} situacao={situacao} hoje={hoje} aoTentar={agenda.recarregar} />;
  // no celular o dia e os goals vêm antes do que é para ler com calma, na tela e para o leitor de tela
  const embaixo = (noCelular ? [quadroDaAgenda, quadroDosGoals, ...aTrabalhar, quadroDoTempo] : [...aTrabalhar, quadroDosGoals, quadroDaAgenda]).filter(Boolean);

  return (
    <>
      <Cabeca
        titulo={t(C.inicio)}
        sub={
          <>
            {daPlanilha && <b className={classes('hm-periodo', periodo && 'com-datas')}>{t(F.ultimos30)}</b>} <PeriodoEAtualizado dias={periodo && daPlanilha ? [periodo.inicio, periodo.fim] : []} conferidaEm={conferidaEm} />
          </>
        }
      />
      <EnvioParado conferidaEm={conferidaEm} />
      <div className="g-home">
        {daPlanilha && !comScrims && <Vazio titulo={t(I.semNadaEm30Dias)} />}
        {noCelular ? (
          alto
        ) : (
          (alto || quadroDoTempo) && (
            <div className={classes('hm-alto', alto && quadroDoTempo && 'dois')}>
              {alto}
              {quadroDoTempo}
            </div>
          )
        )}
        {embaixo.length > 0 && <div className={`hm-baixo hm-b${embaixo.length}`}>{embaixo}</div>}
      </div>
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={daPlanilha ? naoContados : []} />
    </>
  );
}
