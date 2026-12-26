import { mesmoJogador } from '../../../../shared/goals';
import { classes } from '../../componentes/classes';
import { IconeGoals } from '../../componentes/Icones';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { useEu } from '../../nucleo/sessao';
import { useVisao } from '../../nucleo/visao';
import { goals as T } from '../../textos/goals';
import { diaDeHoje, placarDosGoals } from '../goals/contas';
import { useGoals } from '../goals/useGoals';

/** Os goals do jogador no cartão dele: "0 / 1" = nenhum feito, um em aberto. Só para a conta que vê os goals dele. */
export function GoalsDele({ nome }: { nome: string }) {
  const { ve } = useVisao();
  const { pessoa } = useEu();
  const dele = ve('goals.outros') || (ve('goals.jogadores') && pessoa.jogador !== null && mesmoJogador(pessoa.jogador, nome));
  return dele ? <Placar nome={nome} /> : null;
}

function Placar({ nome }: { nome: string }) {
  const t = useT();
  const { busca } = useEndereco();
  const { goals } = useGoals();
  const { feitos, total } = placarDosGoals(goals ?? [], nome, diaDeHoje());
  // o lugar fica guardado enquanto os goals não chegam: o cartão não pula
  return (
    <Link para={enderecoCom(CAMINHOS.goals, busca, { gpara: nome })} className={classes('jh-goals', goals === null && 'chegando')} aria-label={goals === null ? t(T.placar) : t(T.placarPorExtenso, { feitos, total })}>
      <IconeGoals />
      {t(T.placar)}
      <b>{`${feitos} / ${total}`}</b>
    </Link>
  );
}
