import { useT } from '../nucleo/lingua';
import { jogadores as T } from '../textos/jogadores';

interface Props {
  rounds: number;
  comKills: number;
  comTrocas: number;
  /** Aparece mesmo quando todos os rounds entram em todas as contas. */
  sempre?: boolean;
}

/**
 * De quantos rounds os números saem. Rating, KPR, SRV e KOST dividem só pelos que têm kills, e o Trade só existe onde a planilha tem o
 * nome dos adversários: sem dizer quantos são, a conta não fecharia com o total de rounds.
 */
export function NotaDosRounds({ rounds, comKills, comTrocas, sempre = false }: Props) {
  const t = useT();
  if (!sempre && comKills === rounds && comTrocas === comKills) return null;
  return <p className="nota">{t(comTrocas < comKills ? T.roundsComNomes : T.roundsNaTabela, { n: rounds, k: comKills, t: comTrocas })}</p>;
}
