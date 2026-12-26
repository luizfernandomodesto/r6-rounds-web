import { useCallback, useEffect, useRef, useState } from 'react';
import type { RespostaDaAgenda } from '../../../../shared/agenda';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { repetirAVista } from '../../nucleo/repetir';

/** A agenda do time, pedida de novo de tempos em tempos e ao voltar à aba. `ligada` = false: a conta não a vê, e nada é pedido. */
export function useAgenda(ligada: boolean): { resposta: RespostaDaAgenda | null; erro: ErroDaApi | null; recarregar: () => void } {
  const [resposta, setResposta] = useState<RespostaDaAgenda | null>(null);
  const [erro, setErro] = useState<ErroDaApi | null>(null);
  const vez = useRef(0);
  const recarregar = useCallback(() => {
    const minha = ++vez.current;
    pedir<RespostaDaAgenda>('/api/agenda').then(
      (veio) => {
        if (minha !== vez.current) return;
        setResposta(veio);
        setErro(null);
      },
      (e: unknown) => {
        if (minha === vez.current) setErro(comoErro(e));
      },
    );
  }, []);
  useEffect(() => {
    if (!ligada) return;
    const parar = repetirAVista(recarregar);
    return () => {
      vez.current += 1;
      parar();
    };
  }, [ligada, recarregar]);
  return { resposta, erro, recarregar };
}
