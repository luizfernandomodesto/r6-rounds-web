/** O que a planilha mandou: quando, quantas linhas, os avisos, a remessa em espera e a senha dela. */
import { useEffect, useRef, useState } from 'react';
import type { AvisoDaRemessa, NomeDaTabela, RespostaAdminDados, RespostaChaveDeEnvio, ResumoDaRemessa } from '../../../../shared/contrato';
import { ERROS } from '../../../../shared/mensagens';
import { Botao } from '../../componentes/Botao';
import { Carregando, Erro } from '../../componentes/Estados';
import { Janela } from '../../componentes/Janela';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { diaEHora } from '../../nucleo/atualizado';
import { useDados } from '../../nucleo/dados';
import { ANCORA_DOS_DADOS } from '../../nucleo/destinos';
import { useLingua, useT } from '../../nucleo/lingua';
import { usePedido } from '../../nucleo/usePedido';
import { comum } from '../../textos/comum';
import { pessoas as T } from '../../textos/pessoas';
import { AvisosDaPlanilha } from './AvisosDaPlanilha';
import { Copiavel } from './Copiavel';

const ABAS: Record<NomeDaTabela, typeof comum.abaMapas> = { mapas: comum.abaMapas, rounds: comum.abaRounds, eventos: comum.abaEventos };

type Confirmar = { tipo: 'chave' } | { tipo: 'usar'; id: number } | { tipo: 'voltar'; r: ResumoDaRemessa };

/** `mudancas` sobe a cada ação na página: remover ou rebaixar alguém pode desligar a senha da planilha. */
export function DadosDaPlanilha({ aoMudar, mudancas }: { aoMudar: () => void; mudancas: number }) {
  const t = useT();
  const { lingua } = useLingua();
  const { tentarDeNovo } = useDados();
  const { resposta, erro, recarregar } = usePedido<RespostaAdminDados>('/api/admin/dados');
  const [falha, setFalha] = useState<ErroDaApi | null>(null);
  const [confirmar, setConfirmar] = useState<Confirmar | null>(null);
  const [chaveNova, setChaveNova] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (mudancas) recarregar();
  }, [mudancas, recarregar]);

  // quem veio pelo aviso do alto cai direto aqui: no celular este quadro fica embaixo do das contas
  const quadro = useRef<HTMLElement>(null);
  const chegou = resposta !== null;
  useEffect(() => {
    if (!chegou || window.location.hash !== ANCORA_DOS_DADOS) return;
    const ir = () => quadro.current?.scrollIntoView();
    ir();
    // a lista das contas pode chegar depois e empurrar o quadro: volta a ele, até a pessoa mexer na página
    const vigia = new ResizeObserver(ir);
    vigia.observe(document.body);
    const parar = new AbortController();
    const largar = () => {
      vigia.disconnect();
      parar.abort();
    };
    for (const gesto of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(gesto, largar, { signal: parar.signal, passive: true });
    return largar;
  }, [chegou]);

  const mandar = async (caminho: string, depois?: (veio: unknown) => void) => {
    setOcupado(true);
    setFalha(null);
    try {
      const veio = await pedir(caminho, { corpo: {} });
      depois?.(veio);
    } catch (e) {
      setFalha(comoErro(e));
    }
    setOcupado(false);
    recarregar();
    aoMudar();
  };
  const gerar = () => void mandar('/api/admin/dados/chave', (veio) => setChaveNova((veio as RespostaChaveDeEnvio).chave));

  if (!resposta) return erro ? <Erro erro={erro} aoTentar={recarregar} /> : <Carregando />;
  const { atual, segurada, descartada, anteriores, conferidaEm, ultimaRecusa, chave } = resposta;

  const linhasDe = (r: ResumoDaRemessa) => (
    <ul className="pe-linhas">
      {(Object.keys(ABAS) as NomeDaTabela[]).map((aba) => (
        <li key={aba}>{t(T.linhasDaAba, { aba: t(ABAS[aba]), n: r.linhas[aba] })}</li>
      ))}
    </ul>
  );
  const textoDoAviso = (a: AvisoDaRemessa): string => {
    const comuns = { aba: t(ABAS[a.tabela]), n: a.quantos ?? 0, antes: a.antes ?? 0, agora: a.agora ?? 0, colunas: (a.colunas ?? []).join(', ') };
    const texto = {
      menos_linhas: T.menosLinhas,
      menos_celulas: T.menosCelulas,
      coluna_opcional_faltando: T.colunasFaltando,
      erro_na_planilha: T.errosDeFormula,
      link_estranho: T.linksEstranhos,
      tabela_vazia: T.abaVazia,
    }[a.codigo];
    return t(texto, comuns);
  };
  const avisos = (r: ResumoDaRemessa) =>
    r.avisos.length > 0 && (
      <div className="pe-avisos">
        <h3>{t(T.avisos)}</h3>
        <ul>
          {r.avisos.map((a, i) => (
            <li key={i}>{textoDoAviso(a)}</li>
          ))}
        </ul>
      </div>
    );
  const usar = (id: number) => void mandar(`/api/admin/dados/${id}/usar`, tentarDeNovo);
  const voltar = (id: number) => void mandar(`/api/admin/dados/${id}/voltar`, tentarDeNovo);

  return (
    <section className="cartao pe-dados" ref={quadro}>
      <div className="cab">
        <h2>{t(T.dados)}</h2>
      </div>
      {falha && <Erro erro={falha} />}
      <p>{conferidaEm ? t(T.ultimoContato, diaEHora(conferidaEm)) : t(T.semContato)}</p>
      {atual ? (
        <>
          <p className="nota">{t(T.recebidos, diaEHora(atual.recebidaEm))}</p>
          {linhasDe(atual)}
          {avisos(atual)}
        </>
      ) : (
        <p className="nota">{t(T.semDados)}</p>
      )}

      {ultimaRecusa && (
        <div className="aviso pe-recusa">
          <p>
            <strong>{t(T.recusaDe, diaEHora(ultimaRecusa.quando))}</strong> {ERROS[ultimaRecusa.codigo][lingua]}
            {ultimaRecusa.tabela && ` ${ultimaRecusa.tabela}`}
            {ultimaRecusa.colunas && `: ${ultimaRecusa.colunas.join(', ')}`}
          </p>
        </div>
      )}

      {segurada && (
        <div className="pe-segurada">
          <h3>{t(T.segurada)}</h3>
          <p>{t(T.seguradaTexto)}</p>
          <p className="nota">{t(T.recebidos, diaEHora(segurada.recebidaEm))}</p>
          {linhasDe(segurada)}
          {avisos(segurada)}
          <div className="pe-botoes">
            <Botao variante="primario" disabled={ocupado} onClick={() => setConfirmar({ tipo: 'usar', id: segurada.id })}>
              {t(T.usar)}
            </Botao>
            <Botao disabled={ocupado} onClick={() => void mandar(`/api/admin/dados/${segurada.id}/descartar`, tentarDeNovo)}>
              {t(T.descartar)}
            </Botao>
          </div>
        </div>
      )}

      {descartada && !segurada && <p>{t(T.aindaNaDescartada)}</p>}

      <AvisosDaPlanilha />

      {anteriores.length > 0 && (
        <details className="pe-anteriores">
          <summary>{t(T.anteriores)}</summary>
          <ul>
            {anteriores.map((r) => (
              <li key={r.id}>
                <span>{t(T.recebidos, diaEHora(r.recebidaEm))}</span>
                <Botao disabled={ocupado} onClick={() => setConfirmar({ tipo: 'voltar', r })}>
                  {t(T.restaurar)}
                </Botao>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="pe-chave">
        <h3>{t(T.chave)}</h3>
        <p className="nota">
          {t(T.chaveTexto)} {chave.existe && chave.criadaEm ? t(T.chaveCriada, diaEHora(chave.criadaEm)) : t(T.semChave)}
        </p>
        <Botao disabled={ocupado} onClick={() => (chave.existe ? setConfirmar({ tipo: 'chave' }) : gerar())}>
          {t(T.gerarChave)}
        </Botao>
      </div>

      <Janela
        aberta={confirmar !== null}
        titulo={
          confirmar?.tipo === 'chave' ? t(T.gerarTitulo) : confirmar?.tipo === 'usar' ? t(T.usarTitulo) : confirmar ? t(T.restaurarTitulo, diaEHora(confirmar.r.recebidaEm)) : ''
        }
        confirmar={confirmar?.tipo === 'chave' ? t(T.gerarChave) : confirmar?.tipo === 'usar' ? t(T.usar) : t(T.restaurar)}
        perigo={confirmar?.tipo !== 'voltar'}
        aoConfirmar={() => {
          if (!confirmar) return;
          setConfirmar(null);
          if (confirmar.tipo === 'chave') gerar();
          else if (confirmar.tipo === 'usar') usar(confirmar.id);
          else voltar(confirmar.r.id);
        }}
        aoFechar={() => setConfirmar(null)}
      >
        {confirmar && <p>{t(confirmar.tipo === 'chave' ? T.gerarTexto : confirmar.tipo === 'usar' ? T.usarTexto : T.restaurarTexto)}</p>}
      </Janela>
      <Copiavel titulo={t(T.chaveNova)} texto={t(T.chaveNovaTexto)} valor={chaveNova} aoFechar={() => setChaveNova(null)} />
    </section>
  );
}
