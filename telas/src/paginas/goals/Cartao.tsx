/** O cartão de um goal: o lado, o texto, o anexo, o prazo e, embaixo, o progresso. */
import type { ReactNode } from 'react';
import { type Anexo, type Goal, type Progresso, PROGRESSOS } from '../../../../shared/goals';
import { classes } from '../../componentes/classes';
import { IconeAtaque, IconeCadeado, IconeCalendario, IconeCerto, IconeChevron, IconeDefesa, IconeFolha, IconeLapis, IconeLixeira, IconePlay } from '../../componentes/Icones';
import { diaEHora } from '../../nucleo/atualizado';
import { mostrarData } from '../../nucleo/datas';
import { useT } from '../../nucleo/lingua';
import { goals as T, nomesDoProgresso } from '../../textos/goals';
import type { Texto, Valores } from '../../textos/tipos';
import { LinkDoVideo } from '../../video/LinkDoVideo';
import { comecoDoTexto, type Falta, pedacosDoTexto, quantoFalta, quemVePrivado, tamanhoEmPalavras } from './contas';
import { enderecoDoAnexo } from './envio';

export interface AcoesDoGoal {
  mudarProgresso: (goal: Goal, progresso: Progresso) => void;
  editar: (goal: Goal) => void;
  apagar: (goal: Goal) => void;
}

/** O que uma linha do quadro precisa saber: o dia de hoje, abrir um anexo e as ações, que só aparecem nos goals em que esta conta mexe. */
export interface DoQuadro {
  hoje: string;
  abrir: (anexo: Anexo) => void;
  acoes: AcoesDoGoal;
}

export const LADOS = {
  ambos: { nome: T.ambos, icones: [IconeAtaque, IconeDefesa] },
  atk: { nome: T.ataque, icones: [IconeAtaque] },
  def: { nome: T.defesa, icones: [IconeDefesa] },
} as const;

/** "5 Days Left", "Overdue"... */
export function palavrasDoPrazo(falta: Falta): [Texto, Valores?] {
  if (falta.quando === 'dias') return [T.nDias, { n: falta.dias }];
  return [falta.quando === 'passou' ? T.passou : falta.quando === 'hoje' ? T.hoje : T.amanha];
}

function TextoDoGoal({ texto }: { texto: string }) {
  return (
    <p className="gl-texto">
      {pedacosDoTexto(texto).map(({ texto: pedaco, link }, i) =>
        link ? (
          <LinkDoVideo key={i} url={link}>
            {pedaco.replace(/^https:\/\/(www\.)?/, '')}
          </LinkDoVideo>
        ) : (
          pedaco
        ),
      )}
    </p>
  );
}

function AnexoDoGoal({ anexo, abrir }: { anexo: Anexo; abrir: (anexo: Anexo) => void }) {
  const t = useT();
  const endereco = enderecoDoAnexo(anexo.id);
  if (anexo.tipo === 'pdf') {
    return (
      <a className="gl-pdf" href={endereco} target="_blank" rel="noopener noreferrer" aria-label={t(T.verPdf, { nome: anexo.nome })}>
        <IconeFolha />
        <span>
          <b>{anexo.nome}</b>
          <small>{tamanhoEmPalavras(anexo.tamanho)}</small>
        </span>
      </a>
    );
  }
  const video = anexo.tipo === 'video';
  return (
    <button type="button" className="gl-midia" aria-label={t(video ? T.verVideo : T.verImagem, { nome: anexo.nome })} onClick={() => abrir(anexo)}>
      {video ? <video src={`${endereco}#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} /> : <img src={endereco} alt="" loading="lazy" decoding="async" />}
      {video && (
        <span className="gl-play">
          <IconePlay />
        </span>
      )}
    </button>
  );
}

function Prazo({ goal, hoje }: { goal: Goal; hoje: string }) {
  const t = useT();
  if (goal.progresso === 'feito') {
    return (
      <p className="gl-prazo">
        <IconeCerto />
        {/* o pé do cartão já diz que está feito: aqui vai só o dia */}
        <span className="so-leitor">{t(nomesDoProgresso.feito)}</span>
        {goal.feitoEm && <span>{diaEHora(goal.feitoEm).dia}</span>}
      </p>
    );
  }
  const falta = quantoFalta(goal, hoje);
  return (
    <p className={classes('gl-prazo', falta && `gl-${falta.quando}`)}>
      <IconeCalendario />
      <span>{goal.prazo ? mostrarData(goal.prazo) : t(T.semPrazo)}</span>
      {falta && <b>{t(...palavrasDoPrazo(falta))}</b>}
    </p>
  );
}

/** O pé do cartão, na cor do progresso. Quem pode mexer troca ali mesmo. */
function PeDoProgresso({ goal, nome, aoMudar }: { goal: Goal; nome: string; aoMudar: ((progresso: Progresso) => void) | null }) {
  const t = useT();
  const { progresso } = goal;
  const caixa = (dentro: ReactNode) => (
    <div className={`gl-pe gl-${progresso}`}>
      <i aria-hidden="true" />
      {dentro}
    </div>
  );
  if (!aoMudar) return caixa(<span>{t(nomesDoProgresso[progresso])}</span>);
  return caixa(
    <>
      <select aria-label={nome} value={progresso} onChange={(e) => aoMudar(e.target.value as Progresso)}>
        {PROGRESSOS.map((p) => (
          <option key={p} value={p}>
            {t(nomesDoProgresso[p])}
          </option>
        ))}
      </select>
      <IconeChevron />
    </>,
  );
}

/** "Private (Only Staff, Trovao And Zebrinha Can See)": quem vê o goal privado, pelo nome. */
export function privadoPara(jogador: string, criadorPlayer: string | null): [Texto, Valores] {
  const nomes = quemVePrivado(jogador, criadorPlayer);
  return [T.privadoPara, { nomes: nomes.slice(0, -1).join(', '), ultimo: nomes.at(-1)! }];
}

/** O goal privado: o cadeado e, onde cabe, a palavra. Quem mais vê é dito ao passar o mouse. */
export function Privado({ goal, soCadeado = false }: { goal: Goal; soCadeado?: boolean }) {
  const t = useT();
  if (!goal.privado || goal.jogador === null) return null;
  return (
    <span className={soCadeado ? 'gl-cadeado' : 'gl-privado'} title={t(...privadoPara(goal.jogador, goal.criadorPlayer))}>
      <IconeCadeado />
      <span className={classes(soCadeado && 'so-leitor')}>{t(T.privado)}</span>
    </span>
  );
}

export function Cartao({ goal, quadro }: { goal: Goal; quadro: DoQuadro }) {
  const t = useT();
  const { hoje, abrir } = quadro;
  const acoes = goal.mexe ? quadro.acoes : null;
  const { nome, icones } = LADOS[goal.lado];
  // os botões de todos os cartões são iguais: quem ouve a tela precisa saber de qual goal é cada um
  const doGoal = (acao: Texto) => `${t(acao)}: ${comecoDoTexto(goal.texto)}`;
  return (
    <li data-goal={goal.id} className={classes('gl-cartao', `gl-lado-${goal.lado}`, goal.progresso === 'feito' && 'gl-concluido')}>
      <div className="gl-dentro">
        <div className="gl-alto">
          <span className="gl-etiquetas">
            <span className="gl-lado">
              {icones.map((Icone, i) => (
                <Icone key={i} />
              ))}
              {t(nome)}
            </span>
            <Privado goal={goal} />
          </span>
          {acoes && (
            <span className="gl-acoes">
              <button type="button" title={t(T.editar)} aria-label={doGoal(T.editar)} onClick={() => acoes.editar(goal)}>
                <IconeLapis />
              </button>
              <button type="button" title={t(T.apagar)} aria-label={doGoal(T.apagar)} onClick={() => acoes.apagar(goal)}>
                <IconeLixeira />
              </button>
            </span>
          )}
        </div>
        <TextoDoGoal texto={goal.texto} />
        {goal.anexo && <AnexoDoGoal anexo={goal.anexo} abrir={abrir} />}
        <Prazo goal={goal} hoje={hoje} />
      </div>
      <PeDoProgresso goal={goal} nome={doGoal(T.progresso)} aoMudar={acoes && ((p) => acoes.mudarProgresso(goal, p))} />
    </li>
  );
}
