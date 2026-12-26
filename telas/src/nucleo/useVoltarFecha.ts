import { useCallback, useEffect, useEffectEvent } from 'react';

const naJanela = (): boolean => (window.history.state as { janela?: boolean } | null)?.janela === true;

/** A volta marcada quando uma janela sai da tela. */
let volta: number | undefined;

/**
 * O "voltar" do aparelho fecha a janela em vez de sair da página: ela põe uma entrada no histórico, com o mesmo endereço, e a tira ao
 * fechar de outro jeito. Devolve a função que põe a entrada de novo, para quando `aoVoltar` só pergunta e a pessoa resolve ficar (o
 * navegador pula uma entrada posta sem ninguém tocar em nada).
 */
export function useVoltarFecha(aoVoltar: () => void): () => void {
  const voltou = useEffectEvent(aoVoltar);
  const entrar = useCallback(() => {
    if (!naJanela()) window.history.pushState({ janela: true }, '');
  }, []);
  useEffect(() => {
    // outra janela abriu logo em seguida (ou o React montou esta duas vezes, em desenvolvimento): a entrada que está lá serve
    window.clearTimeout(volta);
    entrar();
    const ouvir = () => {
      if (!naJanela()) voltou();
    };
    window.addEventListener('popstate', ouvir);
    return () => {
      window.removeEventListener('popstate', ouvir);
      volta = window.setTimeout(() => {
        if (naJanela()) window.history.back();
      });
    };
  }, [entrar]);
  return entrar;
}
