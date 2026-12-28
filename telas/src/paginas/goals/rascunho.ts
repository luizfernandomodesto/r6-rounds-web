/**
 * O que estava escrito na janela quando ela saiu da tela sem ninguém a fechar: a sessão acabou no meio, ou o "voltar" do navegador saiu
 * da página. Fica só na memória desta aba, e só volta para a mesma conta.
 */
import type { Goal, LadoDoGoal } from '../../../../shared/goals';

export interface Escrito {
  jogador: string;
  privado: boolean;
  lado: LadoDoGoal;
  texto: string;
  data: string;
  semPrazo: boolean;
  /** O arquivo escolhido; null = o anexo foi tirado; undefined = o anexo não mudou. */
  arquivo: File | null | undefined;
}

export interface Rascunho {
  /** O id da conta. */
  de: string;
  /** O goal que estava sendo mudado; null = era um novo. */
  goal: Goal | null;
  escrito: Escrito;
}

let guardado: Rascunho | null = null;

export const guardarRascunho = (rascunho: Rascunho | null): void => {
  guardado = rascunho;
};
export const rascunhoDe = (conta: string): Rascunho | null => (guardado?.de === conta ? guardado : null);
