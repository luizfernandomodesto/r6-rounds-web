import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Remessa, RespostaSituacaoDosDados, SituacaoDaPlanilha } from '../../../shared/contrato';
import { anexarOponentes } from '../../../shared/painel/src/analises/index.ts';
import { type Dados, lerPlanilha } from '../../../shared/painel/src/index.ts';
import type { NomesTrocados, RespostaLogos } from '../../../shared/times';
import type { Enviadas } from '../componentes/times';
import { buscar, comoErro, ErroDaApi, pedir } from './api';
import { PERGUNTAR_A_CADA } from './atualizado';
import { ComLogos } from './logos';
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

interface LogosBaixadas {
  versao: string;
  enviadas: Enviadas;
  nomes: NomesTrocados;
}

/** Com erro, a tela segue com as que já tem, e a próxima pergunta tenta de novo. */
async function baixarLogos(): Promise<LogosBaixadas | ErroDaApi> {
  try {
    const { versao, logos, nomes = {} } = await pedir<RespostaLogos>('/api/logos');
    return { versao, enviadas: new Map(Object.entries(logos)), nomes: new Map(Object.entries(nomes)) };
  } catch (erro) {
    return comoErro(erro);
  }
}

export function ComDados({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoDosDados>({ fase: 'carregando' });
  const [vez, setVez] = useState(0);
  const versaoNaTela = useRef<string | null>(null);
  const [logos, setLogos] = useState<{ enviadas: Enviadas; nomes: NomesTrocados; prontas: boolean; falha: ErroDaApi | null }>({ enviadas: new Map(), nomes: new Map(), prontas: false, falha: null });
  const versaoDasLogos = useRef<string | null>(null);
  const porLogos = useCallback((novas: LogosBaixadas | ErroDaApi) => {
    if (novas instanceof ErroDaApi) return setLogos((antes) => ({ ...antes, falha: novas }));
    versaoDasLogos.current = novas.versao;
    setLogos({ enviadas: novas.enviadas, nomes: novas.nomes, prontas: true, falha: null });
  }, []);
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
    // as logos e os nomes entram junto com os números: os de antes não aparecem primeiro
    void Promise.all([carregar(), baixarLogos()]).then(([novo, novas]) => {
      if (!vale || !novo) return;
      porLogos(novas);
      versaoNaTela.current = novo.fase === 'pronto' ? novo.versao : null;
      setEstado(novo);
    });
    return () => {
      vale = false;
    };
  }, [vez, porLogos]);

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
        // (sem a versão delas na resposta: o site voltou para antes de as logos existirem)
        if (situacao.logos !== undefined && situacao.logos !== versaoDasLogos.current) {
          const novas = await baixarLogos();
          if (!vale) return;
          porLogos(novas);
        }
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
  }, [atualizar, esconder, porLogos]);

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
  const recarregarLogos = useCallback(async () => {
    const novas = await baixarLogos();
    porLogos(novas);
    return novas instanceof ErroDaApi ? null : novas.enviadas;
  }, [porLogos]);
  const valorDasLogos = useMemo(() => ({ ...logos, recarregar: recarregarLogos }), [logos, recarregarLogos]);
  return (
    <ComLogos value={valorDasLogos}>
      <Contexto.Provider value={valor}>{children}</Contexto.Provider>
    </ComLogos>
  );
}

export function useDados(): Valor {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useDados fora de ComDados');
  return valor;
}
