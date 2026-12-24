/** Um GET que a tela mostra: o que veio, o erro e "pedir de novo" (sem apagar o que já está na tela). */
import { useCallback, useEffect, useState } from 'react';
import { comoErro, type ErroDaApi, pedir } from './api';

export function usePedido<T>(caminho: string): { resposta: T | null; erro: ErroDaApi | null; recarregar: () => void } {
  const [resposta, setResposta] = useState<T | null>(null);
  const [erro, setErro] = useState<ErroDaApi | null>(null);
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let vale = true;
    pedir<T>(caminho).then(
      (veio) => {
        if (!vale) return;
        setResposta(veio);
        setErro(null);
      },
      (e: unknown) => vale && setErro(comoErro(e)),
    );
    return () => {
      vale = false;
    };
  }, [caminho, vez]);
  const recarregar = useCallback(() => setVez((n) => n + 1), []);
  return { resposta, erro, recarregar };
}
