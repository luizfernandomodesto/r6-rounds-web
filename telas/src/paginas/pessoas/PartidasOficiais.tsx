/** A sincronização das partidas oficiais: como está, o que trazer, pausar, reler, desfazer e a chave do coletor. */
import { type SubmitEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import type { RespostaChaveDeEnvio } from '../../../../shared/contrato';
import { COMO_COMBINAR, type ConfigDasPartidas, LIMITES_DA_CONFIG, type RespostaAdminPartidas } from '../../../../shared/partidas.ts';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { Carregando, Erro } from '../../componentes/Estados';
import { Janela } from '../../componentes/Janela';
import { Seg } from '../../componentes/Seg';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { diaEHora } from '../../nucleo/atualizado';
import { ANCORA_DAS_PARTIDAS } from '../../nucleo/destinos';
import { useT } from '../../nucleo/lingua';
import { useIrAoQuadro } from '../../nucleo/useIrAoQuadro';
import { usePedido } from '../../nucleo/usePedido';
import { partidas as T } from '../../textos/partidas';
import { AvisoDaSincronizacao } from '../partidas/Sincronizacao';
import { Copiavel } from './Copiavel';

type Confirmar = 'chave' | 'reler' | 'desfazer';

/** `mudancas` sobe a cada ação na página: remover ou rebaixar alguém pode desligar a chave. */
export function PartidasOficiais({ aoMudar, mudancas }: { aoMudar: () => void; mudancas: number }) {
  const t = useT();
  const { resposta, erro, recarregar } = usePedido<RespostaAdminPartidas>('/api/admin/partidas');
  const [falha, setFalha] = useState<ErroDaApi | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState<Confirmar | null>(null);
  const [chaveNova, setChaveNova] = useState<string | null>(null);
  useEffect(() => {
    if (mudancas) recarregar();
  }, [mudancas, recarregar]);

  // quem veio pelo link da tela das partidas cai direto aqui
  const quadro = useRef<HTMLElement>(null);
  useIrAoQuadro(quadro, ANCORA_DAS_PARTIDAS, resposta !== null);

  const mandar = async <R,>(caminho: string, corpo: object = {}): Promise<R | null> => {
    setOcupado(true);
    setFalha(null);
    let veio: R | null = null;
    try {
      veio = await pedir<R>(`/api/admin/partidas/${caminho}`, { corpo });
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
  const { situacao, config, guardadas, semPartida, invalidas, ultima, relendo, chave } = resposta;
  const janela = {
    chave: { titulo: T.gerarChave, texto: T.gerarTexto, fazer: () => void gerar() },
    reler: { titulo: T.reler, texto: T.relerTexto, fazer: () => void mandar('reler') },
    desfazer: { titulo: T.desfazer, texto: T.desfazerTexto, fazer: () => ultima && void mandar(`${ultima.id}/desfazer`) },
  };
  const aConfirmar = confirmar && janela[confirmar];

  return (
    <section className="cartao pe-partidas" ref={quadro}>
      <div className="cab">
        <h2>{t(T.titulo)}</h2>
      </div>
      {falha && <Erro erro={falha} />}
      <AvisoDaSincronizacao
        situacao={situacao}
        acao={
          situacao.fase === 'pausada' && (
            <Botao variante="primario" disabled={ocupado} onClick={() => void mandar('retomar')}>
              {t(T.retomar)}
            </Botao>
          )
        }
      />
      <p>{t(T.guardadas, { n: guardadas })}</p>
      {relendo && <p className="nota">{t(T.relendo)}</p>}
      {semPartida.length > 0 && <p className="nota">{t(T.semPartida, { nomes: semPartida.join(', ') })}</p>}
      {invalidas > 0 && <p className="nota">{t(T.invalidas, { n: invalidas })}</p>}
      {ultima && <p className="nota">{t(T.ultimaAtualizacao, { ...diaEHora(ultima.quando), novas: ultima.novas, atualizadas: ultima.atualizadas })}</p>}
      <div className="pe-botoes">
        {situacao.fase !== 'pausada' && (
          <Botao disabled={ocupado} onClick={() => void mandar('pausar')}>
            {t(T.pausar)}
          </Botao>
        )}
        {guardadas > 0 && (
          <Botao disabled={ocupado} onClick={() => setConfirmar('reler')}>
            {t(T.reler)}
          </Botao>
        )}
        {ultima && (
          <Botao disabled={ocupado} onClick={() => setConfirmar('desfazer')}>
            {t(T.desfazer)}
          </Botao>
        )}
      </div>

      <Filtro config={config} ocupado={ocupado} salvar={(campos) => mandar<RespostaAdminPartidas>('config', campos)} />

      <div className="po-parte">
        <h3>{t(T.chave)}</h3>
        <p className="nota">
          {t(T.chaveTexto)} {chave.criadaEm === null ? t(T.semChaveAinda) : t(T.chaveCriada, diaEHora(chave.criadaEm))}
        </p>
        <Botao disabled={ocupado} onClick={() => (chave.existe ? setConfirmar('chave') : void gerar())}>
          {t(T.gerarChave)}
        </Botao>
      </div>

      <Janela
        aberta={aConfirmar !== null}
        titulo={aConfirmar ? t(aConfirmar.titulo) : ''}
        confirmar={aConfirmar ? t(aConfirmar.titulo) : ''}
        perigo={confirmar !== 'reler'}
        aoConfirmar={() => {
          setConfirmar(null);
          aConfirmar?.fazer();
        }}
        aoFechar={() => setConfirmar(null)}
      >
        {aConfirmar && <p>{t(aConfirmar.texto)}</p>}
      </Janela>
      <Copiavel titulo={t(T.chaveNova)} texto={t(T.chaveNovaTexto)} valor={chaveNova} aoFechar={() => setChaveNova(null)} />
    </section>
  );
}

/** O servidor só recebe textos; "-" é o campo vazio. */
const ouTraco = (texto: string): string => texto.trim() || '-';

/** O que a pessoa escreveu fica como está, também depois de salvar: o resto do quadro se atualiza sem mexer aqui. */
function Filtro({ config, ocupado, salvar }: { config: ConfigDasPartidas; ocupado: boolean; salvar: (campos: object) => Promise<unknown> }) {
  const t = useT();
  const [tudo, setTudo] = useState(config.tudo);
  const [campeonatos, setCampeonatos] = useState(config.campeonatos.join('\n'));
  const [times, setTimes] = useState(config.times.join('\n'));
  const [combinar, setCombinar] = useState(config.combinar);
  const [dias, setDias] = useState(config.dias === null ? '' : String(config.dias));
  const [pausa, setPausa] = useState(String(config.pausa / 1000));
  const [teto, setTeto] = useState(String(config.teto));
  const [intervalo, setIntervalo] = useState(String(config.intervalo));
  const [salvo, setSalvo] = useState(false);
  const mudar = <V,>(guardar: (v: V) => void) => (v: V) => {
    guardar(v);
    setSalvo(false);
  };
  const enviar = async (evento: SubmitEvent) => {
    evento.preventDefault();
    const veio = await salvar({ tudo: tudo ? 'sim' : 'nao', campeonatos: ouTraco(campeonatos), times: ouTraco(times), combinar, dias: ouTraco(dias), pausa: String(Math.round(Number(pausa) * 1000)), teto, intervalo });
    setSalvo(veio !== null);
  };
  const numero = (rotulo: string, valor: string, guardar: (v: string) => void, [min, max]: readonly [number, number], ajuda?: string, obrigatorio = true): ReactNode => (
    <Campo rotulo={rotulo} ajuda={ajuda} type="number" inputMode="numeric" min={min} max={max} step={1} required={obrigatorio} value={valor} onChange={(e) => mudar(guardar)(e.target.value)} />
  );
  return (
    <form className="po-parte po-filtro" onSubmit={(e) => void enviar(e)}>
      <h3>{t(T.filtro)}</h3>
      <div className="campo">
        <span className="rot">{t(T.oQue)}</span>
        <Seg
          rotulo={t(T.oQue)}
          valor={tudo ? 'todas' : 'escolhidas'}
          opcoes={[{ valor: 'escolhidas', nome: t(T.soEscolhidas) }, { valor: 'todas', nome: t(T.todas) }]}
          aoMudar={mudar((v: string) => setTudo(v === 'todas'))}
        />
        {tudo && <span className="ajuda">{t(T.todasAjuda)}</span>}
      </div>
      {/* com todas, as listas continuam escritas, apagadas: dá para voltar a elas */}
      <fieldset className="po-escolhas" disabled={tudo}>
        <Lista rotulo={t(T.campeonatos)} ajuda={t(T.campeonatosAjuda)} valor={campeonatos} aoMudar={mudar(setCampeonatos)} />
        <Lista rotulo={t(T.times)} ajuda={t(T.timesAjuda)} valor={times} aoMudar={mudar(setTimes)} />
        <div className="campo">
          <span className="rot">{t(T.combinar)}</span>
          <Seg
            rotulo={t(T.combinar)}
            valor={combinar}
            opcoes={COMO_COMBINAR.map((valor) => ({ valor, nome: t(valor === 'qualquer' ? T.qualquer : T.asDuas) }))}
            aoMudar={mudar(setCombinar)}
          />
        </div>
      </fieldset>
      <div className="po-numeros">
        {numero(t(T.dias), dias, setDias, LIMITES_DA_CONFIG.dias, t(T.diasAjuda), false)}
        {numero(t(T.teto), teto, setTeto, LIMITES_DA_CONFIG.teto)}
        {numero(t(T.pausa), pausa, setPausa, [LIMITES_DA_CONFIG.pausa[0] / 1000, LIMITES_DA_CONFIG.pausa[1] / 1000])}
        {numero(t(T.intervalo), intervalo, setIntervalo, LIMITES_DA_CONFIG.intervalo)}
      </div>
      <p className="nota">{t(T.intervaloAjuda)}</p>
      <Botao type="submit" disabled={ocupado}>
        {t(T.salvar)}
      </Botao>
      <p className="nota" role="status">
        {salvo && t(T.salvo)}
      </p>
    </form>
  );
}

function Lista({ rotulo, ajuda, valor, aoMudar }: { rotulo: string; ajuda: string; valor: string; aoMudar: (v: string) => void }) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <span className="entrada">
        <textarea id={id} aria-describedby={`${id}-ajuda`} maxLength={1500} spellCheck={false} value={valor} onChange={(e) => aoMudar(e.target.value)} />
      </span>
      <span className="ajuda" id={`${id}-ajuda`}>
        {ajuda}
      </span>
    </div>
  );
}
