import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { type EventoDaAgenda, eventosDoDia, type RespostaDaAgenda } from '../../../../shared/agenda';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeAnterior, IconeCalendario, IconeProximo } from '../../componentes/Icones';
import { diaEHora, diaNaLingua } from '../../nucleo/atualizado';
import { mostrarData } from '../../nucleo/datas';
import { useLingua, useT } from '../../nucleo/lingua';
import { useVeAvisos } from '../../nucleo/sessao';
import { agenda as T, diasCurtos, diasDaSemana } from '../../textos/agenda';
import { comum as C } from '../../textos/comum';
import { useAgora } from '../comuns/Atualizado';
import { depoisDoDia, diaDaSemana, horarioNoDia, parouDeChegar, type Situacao, somarDias } from './agenda';

/** Quantos eventos do dia cabem; com mais que isto, o último lugar é do botão que mostra o resto. */
const CABEM = 5;
/** Até este número, cada evento é um bloco grande. */
const POUCOS = 3;
/** O dia e os próximos dias juntos ocupam no máximo isto; o dia vazio ocupa um lugar, o do aviso. */
const LINHAS = 4;

interface Props {
  resposta: RespostaDaAgenda | null;
  situacao: Situacao;
  hoje: string;
  aoTentar: () => void;
}

/** O que o time tem marcado no dia: o nome, a hora de começar e a de acabar. As setas trocam o dia; embaixo, o que vem depois dele. */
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
        <Dia key={dia} eventos={eventosDoDia(agenda.eventos, dia)} dia={dia} depois={depoisDoDia(agenda.eventos, dia, agenda.ate, LINHAS - 1)} />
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

/** O nome e a hora de um evento, como aparecem num dia. */
function Evento({ evento, dia }: { evento: EventoDaAgenda; dia: string }) {
  const t = useT();
  const horario = horarioNoDia(evento, dia);
  return (
    <>
      <b>{evento.titulo || t(T.semNome)}</b>
      <span>{!horario ? t(T.diaTodo) : horario.inicio === null ? t(T.ate, { fim: horario.fim }) : t(T.horario, { inicio: horario.inicio, fim: horario.fim })}</span>
    </>
  );
}

/** Um evento de outro dia: a data num quadradinho, o nome e a hora do lado. */
function Proximo({ dia, evento }: ReturnType<typeof depoisDoDia>[number]) {
  const t = useT();
  return (
    <li>
      <span className="ha-data">
        <small>{t(diasCurtos[diaDaSemana(dia)]!)}</small>
        <strong>{Number(dia.slice(8))}</strong>
      </span>
      <p>
        <Evento evento={evento} dia={dia} />
      </p>
    </li>
  );
}

function Dia({ eventos, dia, depois }: { eventos: readonly EventoDaAgenda[]; dia: string; depois: ReturnType<typeof depoisDoDia> }) {
  const t = useT();
  const lista = useRef<HTMLUListElement>(null);
  // a altura que a lista tinha fechada: aberta, ela não passa disso no computador
  const [altura, setAltura] = useState<number | null>(null);
  const aberta = altura !== null;
  const aVista = eventos.length > CABEM ? CABEM - 1 : eventos.length;
  const resto = eventos.length - aVista;
  const proximos = depois.slice(0, Math.max(0, LINHAS - Math.max(1, eventos.length)));
  useLayoutEffect(() => {
    // como a lista rola por dentro, sem isto abrir não mostraria nada de novo: o primeiro que estava escondido sobe para o alto
    const [ul, li] = [lista.current, lista.current?.children[aVista]];
    if (aberta && ul && li) ul.scrollTop += li.getBoundingClientRect().top - ul.getBoundingClientRect().top;
  }, [aberta, aVista]);
  return (
    <>
      {eventos.length === 0 ? (
        <p className="hm-nada">{t(T.nada)}</p>
      ) : (
        <ul ref={lista} className={classes('ha-lista', eventos.length <= POUCOS && 'ha-poucos', aberta && 'ha-aberta')} style={{ '--altura': `${altura ?? 0}px` } as CSSProperties}>
          {(aberta ? eventos : eventos.slice(0, aVista)).map((e, i) => (
            <li key={i}>
              <Evento evento={e} dia={dia} />
            </li>
          ))}
        </ul>
      )}
      {resto > 0 && (
        <button type="button" className="link ha-mais" aria-expanded={aberta} onClick={() => setAltura(aberta ? null : (lista.current?.offsetHeight ?? 0))}>
          {aberta ? t(T.menos) : t(T.mais, { n: resto })}
        </button>
      )}
      {proximos.length > 0 && (
        <div className="ha-depois">
          <h3>{t(T.proximos)}</h3>
          <ul>
            {proximos.map((x, i) => (
              <Proximo key={i} {...x} />
            ))}
          </ul>
        </div>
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
