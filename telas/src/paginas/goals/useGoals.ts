import { useCallback, useEffect, useRef, useState } from 'react';
import type { Goal, Progresso, RespostaDoGoal, RespostaGoals } from '../../../../shared/goals';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { PERGUNTAR_A_CADA } from '../../nucleo/atualizado';
import { useSessao } from '../../nucleo/sessao';

export interface GoalsDaTela {
  /** null = ainda não chegaram. */
  goals: readonly Goal[] | null;
  /** A lista não chegou. */
  erro: ErroDaApi | null;
  /** Uma mudança que não deu certo (progresso, apagar); some na próxima. */
  falha: ErroDaApi | null;
  recarregar: () => void;
  /** O goal que o servidor devolveu, novo ou mudado, entra na tela. */
  guardar: (goal: Goal) => void;
  mudarProgresso: (goal: Goal, progresso: Progresso) => void;
  apagar: (goal: Goal) => void;
  /** O que fazer com um erro em qualquer escrita: a lista e o que a conta pode fazer são pedidos de novo. */
  aoErrar: (erro: ErroDaApi) => void;
}

/** Os goals desta conta. Outra pessoa pode mexer ao mesmo tempo: a lista é pedida de novo de tempos em tempos, ao voltar à aba e depois de cada erro. */
export function useGoals(): GoalsDaTela {
  const [goals, setGoals] = useState<readonly Goal[] | null>(null);
  const [erro, setErro] = useState<ErroDaApi | null>(null);
  const [falha, setFalha] = useState<ErroDaApi | null>(null);
  const { atualizar } = useSessao();
  /** Cada pedido da lista e cada mudança ganha um número: a resposta de um pedido velho não desfaz o que mudou depois dele. */
  const vez = useRef(0);

  const recarregar = useCallback(() => {
    const minha = ++vez.current;
    pedir<RespostaGoals>('/api/goals').then(
      (veio) => {
        if (minha !== vez.current) return;
        setGoals(veio.goals);
        setErro(null);
      },
      (e: unknown) => {
        if (minha === vez.current) setErro(comoErro(e));
      },
    );
  }, []);

  useEffect(() => {
    recarregar();
    const seAVista = () => {
      if (document.visibilityState === 'visible') recarregar();
    };
    const relogio = window.setInterval(seAVista, PERGUNTAR_A_CADA);
    document.addEventListener('visibilitychange', seAVista);
    return () => {
      vez.current = -1;
      window.clearInterval(relogio);
      document.removeEventListener('visibilitychange', seAVista);
    };
  }, [recarregar]);

  const trocar = useCallback((mudar: (antes: readonly Goal[]) => readonly Goal[]) => {
    vez.current += 1;
    setGoals((antes) => mudar(antes ?? []));
  }, []);

  const guardar = useCallback(
    (goal: Goal) => {
      setFalha(null);
      trocar((antes) => [goal, ...antes.filter((g) => g.id !== goal.id)]);
      recarregar();
    },
    [trocar, recarregar],
  );

  const aoErrar = useCallback(
    (e: ErroDaApi) => {
      recarregar();
      // deixou de ser Staff no meio: os botões saem da tela
      if (e.codigo === 'so_comissao') void atualizar();
    },
    [recarregar, atualizar],
  );

  const escrever = useCallback(
    async (pedido: Promise<unknown>) => {
      try {
        await pedido;
        recarregar();
      } catch (e) {
        setFalha(comoErro(e));
        aoErrar(comoErro(e));
      }
    },
    [recarregar, aoErrar],
  );

  const mudarProgresso = useCallback(
    (goal: Goal, progresso: Progresso) => {
      setFalha(null);
      // aparece já; se o servidor recusar, a lista volta como estava
      trocar((antes) => antes.map((g) => (g.id === goal.id ? { ...g, progresso, feitoEm: progresso === 'feito' ? Date.now() : null } : g)));
      void escrever(pedir<RespostaDoGoal>(`/api/goals/${goal.id}/progresso`, { corpo: { progresso } }));
    },
    [trocar, escrever],
  );

  const apagar = useCallback(
    (goal: Goal) => {
      setFalha(null);
      trocar((antes) => antes.filter((g) => g.id !== goal.id));
      void escrever(pedir(`/api/goals/${goal.id}/apagar`, { corpo: {} }));
    },
    [trocar, escrever],
  );

  return { goals, erro, falha, recarregar, guardar, mudarProgresso, apagar, aoErrar };
}
