import { useState } from 'react';
import { type EventoDaAgenda, eventosDoDia, type RespostaDaAgenda } from '../../../../shared/agenda';
import { Botao } from '../../componentes/Botao';
import { IconeAnterior, IconeCalendario, IconeProximo } from '../../componentes/Icones';
import { diaEHora, diaNaLingua } from '../../nucleo/atualizado';
import { mostrarData } from '../../nucleo/datas';
import { useLingua, useT } from '../../nucleo/lingua';
import { useVeAvisos } from '../../nucleo/sessao';
import { useNoCelular } from '../../nucleo/useTelaEstreita';
import { agenda as T, diasDaSemana } from '../../textos/agenda';
import { comum as C } from '../../textos/comum';
import { useAgora } from '../comuns/Atualizado';
import { diaDaSemana, horarioNoDia, parouDeChegar, type Situacao, somarDias } from './agenda';

/** Quantos eventos do dia aparecem antes do botão que mostra o resto. */
const A_VISTA = { computador: 8, celular: 5 };

interface Props {
  resposta: RespostaDaAgenda | null;
  situacao: Situacao;
  hoje: string;
  aoTentar: () => void;
}

/** O que o time tem marcado no dia: o nome, a hora de começar e a de acabar. As setas trocam o dia. */
export function Agenda({ resposta, situacao, hoje, aoTentar }: Props) {
  const t = useT();
  const veAvisos = useVeAvisos();
  const [passo, setPasso] = useState(0);
  const dia = somarDias(hoje, passo);
  const agenda = situacao === 'certa' ? resposta!.agenda! : null;
  const nome = passo === 0 ? T.hoje : passo === 1 ? T.amanha : passo === -1 ? T.ontem : diasDaSemana[diaDaSemana(dia)]!;
  return (
    <section className="cartao ha" id="schedule" aria-label={t(T.titulo)}>
      <div className="cab">
        <h2>
          <span className="icq" aria-hidden="true">
            <IconeCalendario />
          </span>
          {t(T.titulo)}
        </h2>
        {agenda && (
          // no último dia o botão só fica apagado: desligado de verdade, o foco do teclado se perderia
          <div className="dm-nav">
            <button type="button" aria-label={t(T.diaAnterior)} aria-disabled={dia <= agenda.de} onClick={() => dia > agenda.de && setPasso(passo - 1)}>
              <IconeAnterior />
            </button>
            <button type="button" className="ha-dia" aria-live="polite" {...(passo !== 0 && { title: t(T.voltarAHoje) })} aria-disabled={passo === 0} onClick={() => setPasso(0)}>
              <strong>{t(nome)}</strong>
              <small>{mostrarData(dia)}</small>
            </button>
            <button type="button" aria-label={t(T.diaSeguinte)} aria-disabled={dia >= agenda.ate} onClick={() => dia < agenda.ate && setPasso(passo + 1)}>
              <IconeProximo />
            </button>
          </div>
        )}
      </div>
      {agenda ? (
        // outro dia começa sem a lista aberta
        <Dia key={dia} eventos={eventosDoDia(agenda.eventos, dia)} dia={dia} />
      ) : situacao === 'esperando' ? (
        <div className="osso ha-osso" role="status">
          <span className="so-leitor">{t(C.carregando)}</span>
        </div>
      ) : situacao === 'erro' ? (
        <p className="hm-nada" role="alert">
          {t(T.naoCarregou)}
          <Botao onClick={aoTentar}>{t(C.tentarDeNovo)}</Botao>
        </p>
      ) : (
        <p className="hm-nada">{situacao === 'parada' && veAvisos ? <Parada resposta={resposta} /> : t(T.naoLigada)}</p>
      )}
      {agenda && <Parada resposta={resposta} />}
    </section>
  );
}

function Dia({ eventos, dia }: { eventos: readonly EventoDaAgenda[]; dia: string }) {
  const t = useT();
  const cabem = A_VISTA[useNoCelular() ? 'celular' : 'computador'];
  const [todos, setTodos] = useState(false);
  if (eventos.length === 0) return <p className="hm-nada">{t(T.nada)}</p>;
  const resto = eventos.length - cabem;
  return (
    <>
      <ul className={eventos.length < 3 ? 'ha-lista ha-poucos' : 'ha-lista'}>
        {(todos ? eventos : eventos.slice(0, cabem)).map((e, i) => {
          const horario = horarioNoDia(e, dia);
          return (
            <li key={i}>
              <b>{e.titulo || t(T.semNome)}</b>
              <span>{!horario ? t(T.diaTodo) : horario.inicio === null ? t(T.ate, { fim: horario.fim }) : t(T.horario, { inicio: horario.inicio, fim: horario.fim })}</span>
            </li>
          );
        })}
      </ul>
      {resto > 0 && (
        <button type="button" className="link ha-mais" aria-expanded={todos} onClick={() => setTodos(!todos)}>
          {todos ? t(T.menos) : t(T.mais, { n: resto })}
        </button>
      )}
    </>
  );
}

/** Só para o administrador: a planilha parou de mandar a agenda. */
function Parada({ resposta }: { resposta: RespostaDaAgenda | null }) {
  const t = useT();
  const { lingua } = useLingua();
  const veAvisos = useVeAvisos();
  const agora = useAgora();
  const recebidaEm = resposta?.agenda?.recebidaEm;
  if (!veAvisos || recebidaEm === undefined || !parouDeChegar(recebidaEm, agora)) return null;
  const { dia, hora } = diaEHora(recebidaEm);
  return <span className="ha-parada">{t(T.parada, { dia: diaNaLingua(dia, lingua), hora })}</span>;
}
