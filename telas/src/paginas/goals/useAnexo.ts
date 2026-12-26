import { useCallback, useEffect, useRef, useState } from 'react';
import type { Anexo, TipoDeAnexo } from '../../../../shared/goals';
import { comoErro, type ErroDaApi } from '../../nucleo/api';
import { type ArquivoPronto, ArquivoRecusado, desistirDoAnexo, enviarArquivo, prepararArquivo } from './envio';

interface Arquivo {
  nome: string;
  tipo: TipoDeAnexo;
  tamanho: number;
  previa: string | null;
}

/** O anexo na janela de criar e editar. */
export type EstadoDoAnexo =
  | { fase: 'nenhum' }
  /** O que o goal já tinha. */
  | { fase: 'guardado'; anexo: Anexo }
  | { fase: 'preparando'; nome: string }
  | ({ fase: 'enviando'; parte: number } & Arquivo)
  | ({ fase: 'pronto' } & Arquivo)
  | ({ fase: 'falhou'; erro: ErroDaApi } & Arquivo);

/** Sem anexo, no corpo dos pedidos. */
const NENHUM = '-';

interface Envio {
  estado: EstadoDoAnexo;
  /** O id para pôr no goal, quando acabar; null = não deu certo. */
  id: Promise<string | null>;
  /** Para o que estiver andando e apaga o que já subiu. */
  parar: () => void;
}

const parado = (estado: EstadoDoAnexo, id: string): Envio => ({ estado, id: Promise.resolve(id), parar: () => undefined });

export interface AnexoDaJanela {
  anexo: EstadoDoAnexo;
  /** O último arquivo escolhido não serviu; o que estava lá antes continua. */
  recusado: ArquivoRecusado | null;
  /** Confere o arquivo e começa a mandar na hora. O que estava lá sai. */
  escolher: (arquivo: File) => void;
  tirar: () => void;
  tentarDeNovo: () => void;
  /** O que a pessoa fez com o anexo: o arquivo que escolheu; null = tirou o do goal; undefined = não mexeu. */
  escolhido: () => File | null | undefined;
  /** Espera o envio acabar e diz o id para pôr no goal ("-" = sem anexo); null = não deu certo. */
  esperar: () => Promise<string | null>;
  /** O anexo agora é do goal: fechar a janela não apaga mais. */
  largar: () => void;
}

/** `doRascunho`: o que `escolhido` disse numa janela que saiu da tela no meio; um arquivo é mandado de novo. */
export function useAnexo(doGoal: Anexo | null, doRascunho?: File | null): AnexoDaJanela {
  const [anexo, setAnexo] = useState<EstadoDoAnexo>(() => (doGoal && doRascunho !== null ? { fase: 'guardado', anexo: doGoal } : { fase: 'nenhum' }));
  const [recusado, setRecusado] = useState<ArquivoRecusado | null>(null);
  const agora = useRef<Envio>(parado(anexo, (doRascunho !== null && doGoal?.id) || NENHUM));
  const ultimo = useRef<File | null>(doRascunho ?? null);

  const trocar = useCallback((envio: Envio) => {
    agora.current = envio;
    setAnexo(envio.estado);
  }, []);

  const escolher = useCallback(
    (arquivo: File) => {
      const antes = agora.current;
      const desistencia = new AbortController();
      const { signal } = desistencia;
      let subiu: string | null = null;
      const este: Envio = {
        estado: { fase: 'preparando', nome: arquivo.name },
        id: Promise.resolve(null),
        parar: () => {
          desistencia.abort();
          antes.parar();
          if (subiu) desistirDoAnexo(subiu);
          subiu = null;
        },
      };
      const mostrar = (estado: EstadoDoAnexo) => {
        este.estado = estado;
        if (agora.current === este) setAnexo(estado);
      };
      const mandar = async (): Promise<string | null> => {
        let pronto: ArquivoPronto;
        try {
          pronto = await prepararArquivo(arquivo);
        } catch (e) {
          if (agora.current !== este) return null;
          setRecusado(e instanceof ArquivoRecusado ? e : new ArquivoRecusado('tipo'));
          trocar(antes);
          return antes.id;
        }
        if (signal.aborted) return null;
        antes.parar();
        ultimo.current = arquivo;
        const dados: Arquivo = { nome: pronto.nome, tipo: pronto.tipo, tamanho: pronto.corpo.size, previa: pronto.previa };
        mostrar({ fase: 'enviando', parte: 0, ...dados });
        try {
          const id = await enviarArquivo(pronto, signal, (parte) => mostrar({ fase: 'enviando', parte, ...dados }));
          if (signal.aborted) {
            desistirDoAnexo(id);
            return null;
          }
          subiu = id;
          mostrar({ fase: 'pronto', ...dados });
          return id;
        } catch (e) {
          mostrar({ fase: 'falhou', erro: comoErro(e), ...dados });
          return null;
        }
      };
      setRecusado(null);
      trocar(este);
      este.id = mandar();
    },
    [trocar],
  );

  const tirar = useCallback(() => {
    agora.current.parar();
    setRecusado(null);
    trocar(parado({ fase: 'nenhum' }, NENHUM));
  }, [trocar]);

  const tentarDeNovo = useCallback(() => {
    if (ultimo.current) escolher(ultimo.current);
  }, [escolher]);

  const escolhido = useCallback(() => {
    const { fase } = agora.current.estado;
    if (fase === 'guardado') return undefined;
    return fase === 'nenhum' ? (doGoal ? null : undefined) : ultimo.current;
  }, [doGoal]);

  const esperar = useCallback(async () => {
    // trocou de arquivo no meio: vale o último
    for (;;) {
      const este = agora.current;
      const id = await este.id;
      if (este === agora.current) return id;
    }
  }, []);

  const largar = useCallback(() => {
    agora.current = { ...agora.current, parar: () => undefined };
  }, []);

  useEffect(() => {
    if (!doRascunho) return;
    const relogio = window.setTimeout(() => escolher(doRascunho));
    return () => window.clearTimeout(relogio);
  }, [doRascunho, escolher]);

  // a janela fechou sem salvar: o envio para, e o que já subiu é apagado
  useEffect(() => () => agora.current.parar(), []);

  return { anexo, recusado, escolher, tirar, tentarDeNovo, escolhido, esperar, largar };
}
