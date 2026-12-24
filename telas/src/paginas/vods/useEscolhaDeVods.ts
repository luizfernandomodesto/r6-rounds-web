import { useCallback, useEffect, useMemo, useState } from 'react';
import { navegar, useEndereco } from '../../nucleo/rota';
import { type EscolhaDeVods, escreverEscolha, lerEscolha } from './vods';

/** A escolha só vai para o endereço quando a pessoa para de mexer: cada endereço novo pergunta ao servidor. */
const ESPERA = 500;

/**
 * O texto, o filtro e a ordem da busca de VODs. A tela muda na hora; o endereço, meio segundo depois. Se o endereço
 * mudar por outro motivo (voltar, um link), vale o endereço.
 */
export function useEscolhaDeVods(): [EscolhaDeVods, (parte: Partial<EscolhaDeVods>) => void] {
  const { caminho, busca } = useEndereco();
  const doEndereco = useMemo(() => lerEscolha(busca), [busca]);
  const base = escreverEscolha(doEndereco);
  const [rascunho, setRascunho] = useState<{ base: string; escolha: EscolhaDeVods } | null>(null);
  // o rascunho vale enquanto o endereço é o de quando ele começou, ou já é o dele
  const vale = rascunho !== null && (rascunho.base === base || escreverEscolha(rascunho.escolha) === base);
  const escolha = vale ? rascunho.escolha : doEndereco;
  const pendente = vale && escreverEscolha(rascunho.escolha) !== base ? rascunho.escolha : null;

  useEffect(() => {
    if (!pendente) return;
    const relogio = window.setTimeout(() => {
      navegar(caminho + escreverEscolha(pendente, window.location.search), { trocar: true });
      // daqui em diante o rascunho é o do endereço: se este mudar por fora, o rascunho cai
      setRascunho({ base: escreverEscolha(pendente), escolha: pendente });
    }, ESPERA);
    return () => window.clearTimeout(relogio);
  }, [pendente, caminho]);

  const mudar = useCallback((parte: Partial<EscolhaDeVods>) => setRascunho({ base, escolha: { ...escolha, ...parte } }), [base, escolha]);
  return [escolha, mudar];
}
