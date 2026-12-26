import type { Goal } from '../../../../shared/goals';
import { AvatarDoJogador } from '../../componentes/Avatar';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeGoals, IconeSeta } from '../../componentes/Icones';
import { LogoDa100T } from '../../componentes/Marca';
import { CAMINHOS } from '../../nucleo/destinos';
import { soComuns } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { comum as C } from '../../textos/comum';
import { goals as T } from '../../textos/goals';
import { LADOS, palavrasDoPrazo } from '../goals/Cartao';
import { quantoFalta } from '../goals/contas';

/** Até este número, cada goal é um bloco inteiro; acima dele, uma linha. */
const POUCOS = 3;

interface Props {
  /** Os abertos que contam hoje, o prazo mais perto primeiro; null = ainda não chegaram. */
  lista: readonly Goal[] | null;
  atrasados: number;
  /** Quantos cabem no quadro. */
  cabem: number;
  /** Staff e administradores: a lista é a mesma da aba, e o botão diz quantos são. O jogador vê aqui só os dele e os do time. */
  deTodos: boolean;
  deuErro: boolean;
  hoje: string;
  /** O lugar do jogador na planilha, que dá a cor de quem não tem foto. */
  indiceDe: (nome: string) => number;
  aoTentar: () => void;
}

/** Os goals abertos de quem olha e os do time (Staff e administradores: os de todos), só para ler, e o botão que leva à aba. */
export function GoalsDoInicio({ lista, atrasados, cabem, deTodos, deuErro, hoje, indiceDe, aoTentar }: Props) {
  const t = useT();
  const { busca } = useEndereco();
  const n = lista?.length ?? 0;
  const abertos = n + atrasados;
  return (
    <section className={classes('cartao hg', lista !== null && n < 2 && 'hg-baixo')} id="goals" aria-label={t(C.goals)}>
      <div className="cab">
        <h2>
          <span className="icq" aria-hidden="true">
            <IconeGoals />
          </span>
          {t(C.goals)}
        </h2>
        {atrasados > 0 && <span className="gl-falta gl-passou">{atrasados === 1 ? t(T.umAtrasado) : t(T.nAtrasados, { n: atrasados })}</span>}
      </div>
      {lista === null ? (
        deuErro ? (
          <p className="hm-nada" role="alert">
            {t(T.naoCarregou)}
            <Botao onClick={aoTentar}>{t(C.tentarDeNovo)}</Botao>
          </p>
        ) : (
          <div className="osso hg-osso" role="status">
            <span className="so-leitor">{t(C.carregando)}</span>
          </div>
        )
      ) : n === 0 ? (
        <p className="hm-nada">{t(T.semAbertos)}</p>
      ) : (
        <ul className={classes('hg-lista', n > 1 && n <= POUCOS && 'hg-poucos')}>
          {lista.slice(0, cabem).map((g) => (
            <UmGoal key={g.id} goal={g} hoje={hoje} indiceDe={indiceDe} />
          ))}
        </ul>
      )}
      <Link className="botao hg-todos" para={CAMINHOS.goals + soComuns(busca)}>
        {deTodos && abertos > cabem ? t(T.verOsN, { n: abertos }) : t(T.verTodos)}
        <IconeSeta />
      </Link>
    </section>
  );
}

function UmGoal({ goal, hoje, indiceDe }: { goal: Goal; hoje: string; indiceDe: Props['indiceDe'] }) {
  const t = useT();
  const { nome: lado, icones } = LADOS[goal.lado];
  const falta = quantoFalta(goal, hoje);
  return (
    <li className={`hg-${goal.lado}`}>
      {goal.jogador === null ? (
        <span className="avatar hg-time">
          <LogoDa100T />
        </span>
      ) : (
        <AvatarDoJogador nome={goal.jogador} indice={indiceDe(goal.jogador)} />
      )}
      <p className="hg-alto">
        <span>
          <b>{goal.jogador ?? t(T.time)}</b>
          <span className="hg-lado">
            {icones.map((Icone, i) => (
              <Icone key={i} />
            ))}
            {t(lado)}
          </span>
        </span>
        <span className={classes('gl-falta', falta && `gl-${falta.quando}`)}>{falta ? t(...palavrasDoPrazo(falta)) : t(T.semPrazo)}</span>
      </p>
      <p className="hg-texto">{goal.texto}</p>
    </li>
  );
}
