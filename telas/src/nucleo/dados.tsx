import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Remessa, RespostaSituacaoDosDados, SituacaoDaPlanilha } from '../../../shared/contrato';
import { anexarOponentes } from '../../../shared/painel/src/analises/index.ts';
import { type Dados, lerPlanilha } from '../../../shared/painel/src/index.ts';
import { buscar, comoErro, type ErroDaApi, pedir } from './api';
import { PERGUNTAR_A_CADA } from './atualizado';
import { useEndereco } from './rota';
import { useEu, useSessao } from './sessao';

/**
 * Os dados da planilha, baixados uma vez e guardados só na memória (nunca no navegador: quem for removido não pode
 * continuar com eles). As contas de cada painel são feitas na tela, a partir daqui.
 */
export type EstadoDosDados =
  | { fase: 'carregando' }
  | { fase: 'vazio' }
  | { fase: 'erro'; erro: ErroDaApi }
  | ({ fase: 'pronto'; conferidaEm: number | null; agendaAte: string | null; planilha?: SituacaoDaPlanilha | undefined } & Baixado);

interface Valor {
  estado: EstadoDosDados;
  tentarDeNovo: () => void;
}

const Contexto = createContext<Valor | null>(null);

interface Baixado {
  dados: Dados;
  /** As abas como a planilha mandou (texto puro), para a tabela completa. Também só na memória. */
  tabelas: Remessa['tabelas'];
  versao: string;
  recebidaEm: number | null;
}

async function baixar(): Promise<Baixado> {
  const resposta = await buscar('/api/dados');
  const remessa = (await resposta.json()) as Remessa;
  const recebida = Number(resposta.headers.get('X-Recebida-Em'));
  return {
    // a coluna "Opponent" da Kill Timings (nome de quem matou ou morreu) entra quando a planilha passar a mandar
    dados: anexarOponentes(lerPlanilha(remessa.tabelas), remessa.tabelas),
    tabelas: remessa.tabelas,
    versao: (resposta.headers.get('ETag') ?? '').replace(/^W\//, '').replaceAll('"', ''),
    recebidaEm: Number.isFinite(recebida) && recebida > 0 ? recebida : null,
  };
}

type Pronto = Extract<EstadoDosDados, { fase: 'pronto' }>;

/** Baixa tudo e diz em que estado a página fica. null = a sessão caiu (a tela de entrada já vai aparecer). */
async function carregar(): Promise<EstadoDosDados | null> {
  try {
    const [baixado, situacao] = await Promise.all([baixar(), pedir<RespostaSituacaoDosDados>('/api/dados/situacao')]);
    return { fase: 'pronto', ...baixado, conferidaEm: situacao.conferidaEm, agendaAte: situacao.agendaAte, planilha: situacao.planilha };
  } catch (erro) {
    const e = comoErro(erro);
    if (e.codigo === 'sem_sessao') return null;
    return e.codigo === 'sem_dados' ? { fase: 'vazio' } : { fase: 'erro', erro: e };
  }
}

export function ComDados({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoDosDados>({ fase: 'carregando' });
  const [vez, setVez] = useState(0);
  const versaoNaTela = useRef<string | null>(null);
  const perguntarJa = useRef<() => void>(() => undefined);
  const { caminho, busca } = useEndereco();
  const telaAnterior = useRef(caminho + busca);
  const { atualizar, esconder } = useSessao();
  const { escondidos } = useEu();
  const naTela = useRef(escondidos);
  useEffect(() => {
    naTela.current = escondidos;
  }, [escondidos]);

  useEffect(() => {
    let vale = true;
    void carregar().then((novo) => {
      if (!vale || !novo) return;
      versaoNaTela.current = novo.fase === 'pronto' ? novo.versao : null;
      setEstado(novo);
    });
    return () => {
      vale = false;
    };
  }, [vez]);

  // Com a aba à vista, pergunta de tempos em tempos se a planilha mandou algo novo. É também o que faz quem foi
  // removido cair sem precisar clicar em nada.
  useEffect(() => {
    let vale = true;
    let ultima = Date.now();
    const perguntar = async () => {
      if (document.visibilityState !== 'visible') return;
      ultima = Date.now();
      try {
        const situacao = await pedir<RespostaSituacaoDosDados>('/api/dados/situacao');
        if (!vale) return; // o administrador passou a ver o site como outro tipo de conta: esta resposta é da visão de antes
        // O administrador mudou o que esta conta vê. Para nenhum quadrado aparecer vazio: o que sumiu sai da tela já, antes de
        // os dados dele saírem; o que apareceu só entra depois que os dados dele chegarem.
        const mudou = situacao.escondidos.join() !== naTela.current.join();
        if (mudou) esconder([...new Set([...situacao.escondidos, ...naTela.current])]);
        if (situacao.versao !== null && situacao.versao !== versaoNaTela.current) {
          const novo = await carregar();
          // se a busca nova falhar, os números que já estão na tela continuam
          if (!vale || novo?.fase !== 'pronto') return;
          versaoNaTela.current = novo.versao;
          setEstado(novo);
          if (mudou) await atualizar();
        } else {
          if (mudou) await atualizar();
          const { conferidaEm, agendaAte, planilha } = situacao;
          setEstado((atual): EstadoDosDados => {
            if (atual.fase !== 'pronto') return atual;
            const igual =
              atual.conferidaEm === conferidaEm && atual.agendaAte === agendaAte && atual.planilha?.contato === planilha?.contato &&
              atual.planilha?.segurada === planilha?.segurada && atual.planilha?.descartada === planilha?.descartada;
            return igual ? atual : ({ ...atual, conferidaEm, agendaAte, planilha } satisfies Pronto);
          });
        }
      } catch {
        // sem rede agora: os números que estão na tela continuam; na próxima volta tenta de novo
      }
    };
    perguntarJa.current = () => void perguntar();
    const relogio = window.setInterval(() => void perguntar(), PERGUNTAR_A_CADA);
    const aoVoltar = () => {
      if (document.visibilityState === 'visible' && Date.now() - ultima > PERGUNTAR_A_CADA / 4) void perguntar();
    };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      vale = false;
      window.clearInterval(relogio);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [atualizar, esconder]);

  // Cada troca de tela ou de filtro também pergunta: quem foi removido ou bloqueado cai no próximo toque, sem esperar.
  useEffect(() => {
    if (telaAnterior.current === caminho + busca) return;
    telaAnterior.current = caminho + busca;
    perguntarJa.current();
  }, [caminho, busca]);

  const tentarDeNovo = useCallback(() => {
    setEstado({ fase: 'carregando' });
    setVez((n) => n + 1);
  }, []);
  const valor = useMemo(() => ({ estado, tentarDeNovo }), [estado, tentarDeNovo]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useDados(): Valor {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useDados fora de ComDados');
  return valor;
}
