import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { PapelDoPedido, RespostaEu, RespostaSituacao } from '../../../shared/contrato';
import { comoErro, type ErroDaApi, ouvirSessaoPerdida, pedir } from './api';
import { lembrarComo, vendoComo } from './verComo';

/** Onde a pessoa está em relação ao site. */
export type Sessao =
  | { fase: 'olhando' }
  | { fase: 'fora'; erro: ErroDaApi }
  | { fase: 'sem-configuracao' }
  | { fase: 'instalar' }
  /** `caiu`: a sessão acabou com a pessoa dentro do site, sem ela pedir para sair. */
  | { fase: 'deslogado'; caiu?: true }
  | { fase: 'dentro'; eu: RespostaEu };

interface Valor {
  sessao: Sessao;
  /** Chamar depois de entrar ou de criar o primeiro administrador. */
  entrou: (eu: RespostaEu) => void;
  sair: () => Promise<void>;
  /** Depois de sair de todos os aparelhos (o servidor já derrubou a sessão). */
  saiu: () => void;
  /** Pede de novo quem está dentro, sem piscar a tela (o número de quem espera, o jogador da conta). */
  atualizar: () => Promise<void>;
  /** Esconde já, sem esperar o servidor, o que o administrador acabou de esconder desta conta. */
  esconder: (escondidos: RespostaEu['escondidos']) => void;
  /** O administrador passa a ver o site como Player ou Staff (null = volta a ver como ele mesmo). Sem rede, falha e nada muda. */
  verComo: (papel: PapelDoPedido | null) => Promise<void>;
  /** Olha de novo no servidor (depois de erro, ou ao instalar). */
  olhar: () => void;
}

const Contexto = createContext<Valor | null>(null);

/** Se o servidor não está mostrando o site como outro tipo de conta (entrou outra pessoa, ou esta deixou de ser administrador), a escolha guardada acaba. */
function conferirComo(eu: RespostaEu): RespostaEu {
  if (!eu.vendo) lembrarComo(null);
  return eu;
}

async function descobrir(): Promise<Sessao> {
  try {
    const { instalado, configurado } = await pedir<RespostaSituacao>('/api/situacao', { quieto: true });
    if (!configurado) return { fase: 'sem-configuracao' };
    if (!instalado) return { fase: 'instalar' };
    try {
      return { fase: 'dentro', eu: conferirComo(await pedir<RespostaEu>('/api/eu', { quieto: true })) };
    } catch (erro) {
      if (comoErro(erro).codigo === 'sem_sessao') return { fase: 'deslogado' };
      throw erro;
    }
  } catch (erro) {
    return { fase: 'fora', erro: comoErro(erro) };
  }
}

export function ComSessao({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Sessao>({ fase: 'olhando' });
  const [vez, setVez] = useState(0);

  useEffect(() => {
    let vale = true;
    void descobrir().then((achada) => {
      if (vale) setSessao(achada);
    });
    return () => {
      vale = false;
    };
  }, [vez]);

  // qualquer pedido que volte "sem sessão" (saiu, foi bloqueada ou removida): cai para a entrada na hora
  useEffect(() => ouvirSessaoPerdida(() => setSessao((atual) => (atual.fase === 'dentro' ? { fase: 'deslogado', caiu: true } : atual))), []);

  const entrou = useCallback((eu: RespostaEu) => setSessao({ fase: 'dentro', eu: conferirComo(eu) }), []);
  const sair = useCallback(async () => {
    try {
      await pedir('/api/sair', { corpo: {}, quieto: true });
    } catch {
      // sem rede ou já fora: de qualquer jeito a tela volta para a entrada
    }
    setSessao({ fase: 'deslogado' });
  }, []);
  const saiu = useCallback(() => setSessao({ fase: 'deslogado' }), []);
  const atualizar = useCallback(async () => {
    const como = vendoComo();
    try {
      const eu = await pedir<RespostaEu>('/api/eu');
      if (como !== vendoComo()) return; // o administrador trocou de visão enquanto esta resposta vinha
      conferirComo(eu);
      setSessao((atual) => (atual.fase === 'dentro' ? { fase: 'dentro', eu } : atual));
    } catch {
      // sem sessão já cai pela outra porta; sem rede, fica o que está na tela
    }
  }, []);
  const esconder = useCallback(
    (escondidos: RespostaEu['escondidos']) => setSessao((atual) => (atual.fase === 'dentro' ? { fase: 'dentro', eu: { ...atual.eu, escondidos } } : atual)),
    [],
  );
  const verComo = useCallback(async (papel: PapelDoPedido | null) => {
    const eu = await pedir<RespostaEu>('/api/eu', { como: papel });
    lembrarComo(papel);
    conferirComo(eu);
    setSessao((atual) => (atual.fase === 'dentro' ? { fase: 'dentro', eu } : atual));
  }, []);
  const olhar = useCallback(() => {
    setSessao({ fase: 'olhando' });
    setVez((n) => n + 1);
  }, []);

  const valor = useMemo(() => ({ sessao, entrou, sair, saiu, atualizar, esconder, verComo, olhar }), [sessao, entrou, sair, saiu, atualizar, esconder, verComo, olhar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): Valor {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSessao fora de ComSessao');
  return valor;
}

/** Quem está dentro. Só para usar nas páginas que aparecem depois de entrar. */
export function useEu(): RespostaEu {
  const { sessao } = useSessao();
  if (sessao.fase !== 'dentro') throw new Error('useEu sem sessão');
  return sessao.eu;
}

/**
 * O que precisa de conserto fora do site (a planilha ou a agenda que parou de mandar) só aparece para o administrador, que é quem
 * pode arrumar. Os avisos do que está escrito na planilha ficam em People, só para o dono do site.
 */
export const useVeAvisos = (): boolean => useEu().pessoa.papel === 'admin';
