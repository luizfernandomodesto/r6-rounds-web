/** A coleta dos stats agregados: quando foi a última, voltar para uma anterior, retomar e a chave do coletor. */
import { useEffect, useRef, useState } from 'react';
import type { RespostaChaveDeEnvio } from '../../../../shared/contrato';
import type { RecusaDosStats, RespostaAdminStats } from '../../../../shared/stats.ts';
import { Botao } from '../../componentes/Botao';
import { Carregando, Erro } from '../../componentes/Estados';
import { Janela } from '../../componentes/Janela';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { diaEHoraNaLingua } from '../../nucleo/atualizado';
import { ANCORA_DOS_STATS } from '../../nucleo/destinos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useIrAoQuadro } from '../../nucleo/useIrAoQuadro';
import { usePedido } from '../../nucleo/usePedido';
import { statsPage as T } from '../../textos/statsPage';
import type { Texto } from '../../textos/tipos';
import { AvisoDaColeta } from '../stats/AvisoDaColeta';
import { Copiavel } from './Copiavel';

const MOTIVOS: Record<RecusaDosStats, Texto> = { formato: T.recusaFormato, vazia: T.recusaVazia, muito_menor: T.recusaMenor };

/** `mudancas` sobe a cada ação na página: remover ou rebaixar alguém pode desligar a chave. */
export function StatsAgregados({ aoMudar, mudancas }: { aoMudar: () => void; mudancas: number }) {
  const t = useT();
  const { lingua } = useLingua();
  const quando = (ms: number) => diaEHoraNaLingua(ms, lingua);
  const { resposta, erro, recarregar } = usePedido<RespostaAdminStats>('/api/admin/stats');
  const [falha, setFalha] = useState<ErroDaApi | null>(null);
  const [ocupado, setOcupado] = useState(false);
  /** 'chave', ou a versão para onde voltar. */
  const [confirmar, setConfirmar] = useState<'chave' | number | null>(null);
  const [chaveNova, setChaveNova] = useState<string | null>(null);
  useEffect(() => {
    if (mudancas) recarregar();
  }, [mudancas, recarregar]);

  // quem veio pelo link da tela dos stats cai direto aqui
  const quadro = useRef<HTMLElement>(null);
  useIrAoQuadro(quadro, ANCORA_DOS_STATS, resposta !== null);

  const mandar = async <R,>(caminho: string): Promise<R | null> => {
    setOcupado(true);
    setFalha(null);
    let veio: R | null = null;
    try {
      veio = await pedir<R>(`/api/admin/stats/${caminho}`, { corpo: {} });
    } catch (e) {
      setFalha(comoErro(e));
    }
    setOcupado(false);
    recarregar();
    aoMudar();
    return veio;
  };
  const gerar = async () => setChaveNova((await mandar<RespostaChaveDeEnvio>('chave'))?.chave ?? null);

  if (!resposta) return erro ? <Erro erro={erro} aoTentar={recarregar} /> : <Carregando />;
  const { atual, aviso, recusa, pausa, anteriores, chave } = resposta;
  const titulo = confirmar === 'chave' ? t(T.gerarChave) : t(T.voltar);

  return (
    <section className="cartao pe-stats" ref={quadro}>
      <div className="cab">
        <h2>{t(T.titulo)}</h2>
      </div>
      {falha && <Erro erro={falha} />}
      {aviso && (
        <AvisoDaColeta
          aviso={aviso}
          conferidaEm={atual?.conferidaEm ?? null}
          acao={
            pausa && (
              <Botao variante="primario" disabled={ocupado} onClick={() => void mandar('retomar')}>
                {t(T.retomar)}
              </Botao>
            )
          }
        />
      )}
      {recusa && <p>{t(T.motivoDaRecusa, { ...quando(recusa.quando), motivo: t(MOTIVOS[recusa.codigo]) })}</p>}
      <p>{atual ? t(T.coletado, quando(atual.conferidaEm)) : t(T.nenhumaColeta)}</p>
      {atual && <p className="nota">{t(T.tamanho, { times: atual.contagem.times, jogadores: atual.contagem.jogadores, mapas: atual.contagem.mapas })}</p>}

      {anteriores.length > 0 && (
        <div className="po-parte">
          <h3>{t(T.anteriores)}</h3>
          <ul className="st-anteriores">
            {anteriores.map((a) => (
              <li key={a.id}>
                <span>{t(T.anterior, { ...quando(a.conferidaEm), times: a.contagem.times, jogadores: a.contagem.jogadores })}</span>
                <Botao disabled={ocupado} onClick={() => setConfirmar(a.id)}>
                  {t(T.voltar)}
                </Botao>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="po-parte">
        <h3>{t(T.chave)}</h3>
        <p className="nota">
          {t(T.chaveTexto)} {chave.criadaEm === null ? t(T.semChaveAinda) : t(T.chaveCriada, quando(chave.criadaEm))}
        </p>
        <Botao disabled={ocupado} onClick={() => (chave.existe ? setConfirmar('chave') : void gerar())}>
          {t(T.gerarChave)}
        </Botao>
      </div>

      <Janela
        aberta={confirmar !== null}
        titulo={titulo}
        confirmar={titulo}
        perigo
        aoConfirmar={() => {
          const qual = confirmar;
          setConfirmar(null);
          if (qual === 'chave') void gerar();
          else if (qual !== null) void mandar(`${qual}/voltar`);
        }}
        aoFechar={() => setConfirmar(null)}
      >
        <p>{t(confirmar === 'chave' ? T.gerarTexto : T.voltarTexto)}</p>
      </Janela>
      <Copiavel titulo={t(T.chaveNova)} texto={t(T.chaveNovaTexto)} valor={chaveNova} aoFechar={() => setChaveNova(null)} />
    </section>
  );
}
