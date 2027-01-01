/** Um time da lista: a logo como ela está no site e os dois quadros, cada um sobre o fundo do modo dele. */
import { type ReactNode, useState } from 'react';
import { type ModoDaLogo, MODOS_DA_LOGO, type TimeNaLista } from '../../../../../shared/times';
import { Botao } from '../../../componentes/Botao';
import { classes } from '../../../componentes/classes';
import { IconeAlerta, IconeCerto, IconeEnviar, IconeMais } from '../../../componentes/Icones';
import { logoCompleta } from '../../../componentes/times';
import { useT } from '../../../nucleo/lingua';
import { useLogos, useTeamDisplayName } from '../../../nucleo/logos';
import { logos as T } from '../../../textos/logos';
import { NomeDoTime } from './Nome';

export const NOME_DO_MODO = { claro: T.claro, escuro: T.escuro } as const;
/** Arrastando um arquivo (um texto ou um link arrastado não conta). */
export const trazArquivo = (e: React.DragEvent): boolean => e.dataTransfer.types.includes('Files');

export interface AcoesDoTime {
  escolher: (time: TimeNaLista, modo: ModoDaLogo) => void;
  soltar: (time: TimeNaLista, modo: ModoDaLogo, arquivos: FileList) => void;
  remover: (time: TimeNaLista, modo: ModoDaLogo) => void;
  desfazer: (time: TimeNaLista) => void;
  renomear: (time: TimeNaLista, nome: string | null) => Promise<string | null>;
}

/** O que aconteceu por último com este time nesta visita. */
export type Recado = { tipo: 'erro' | 'abrindo'; texto: string } | { tipo: 'feito'; texto: string; desfaz: boolean };

export function UmTime({ time, acoes, recado, repetido, ocupado, children }: { time: TimeNaLista; acoes: AcoesDoTime; recado: Recado | undefined; repetido: boolean; ocupado: boolean; children?: ReactNode }) {
  const t = useT();
  const nome = useTeamDisplayName()(time.nome);
  return (
    <li className="lg-time" data-time={time.chave}>
      <NomeDoTime time={time} repetido={repetido} ocupado={ocupado} aoMudar={acoes.renomear} />
      <div className="lg-quadros">
        {MODOS_DA_LOGO.map((modo) => (
          <Quadro key={modo} time={time} modo={modo} acoes={acoes} ocupado={ocupado} />
        ))}
      </div>
      <p className={classes('lg-recado', recado?.tipo)} role={recado?.tipo === 'erro' ? 'alert' : 'status'}>
        {recado && (
          <>
            {recado.tipo === 'erro' && <IconeAlerta />}
            {recado.tipo === 'feito' && <IconeCerto />}
            <span>{recado.texto}</span>
          </>
        )}
        {recado?.tipo === 'feito' && recado.desfaz && (
          <button type="button" className="link" disabled={ocupado} aria-label={t(T.desfazerDe, { nome })} onClick={() => acoes.desfazer(time)}>
            {t(T.desfazer)}
          </button>
        )}
      </p>
      {children}
    </li>
  );
}

function Quadro({ time, modo, acoes, ocupado }: { time: TimeNaLista; modo: ModoDaLogo; acoes: AcoesDoTime; ocupado: boolean }) {
  const t = useT();
  const nome = useTeamDisplayName()(time.nome);
  const { enviadas } = useLogos();
  const [porCima, setPorCima] = useState(false);
  const enviada = enviadas.get(time.chave);
  const logo = logoCompleta(time.nome, enviadas);
  const vazio = logo.generica;
  const daqui = enviada?.[modo] !== undefined;
  const estado = daqui
    ? t(T.enviada)
    : vazio
      ? t(T.umaBasta)
      : !logo[modo].startsWith('data:')
        ? t(T.doSite)
        : enviada
          ? t(modo === 'claro' ? T.igualAoEscuro : T.igualAoClaro)
          : t(T.doPrincipal);
  const acao = t(daqui ? T.trocar : T.por);
  const nomeDoModo = t(NOME_DO_MODO[modo]);
  return (
    <div
      className={classes('lg-quadro', modo, vazio && 'vazio', !daqui && !vazio && 'de-outro', porCima && 'por-cima')}
      onDragOver={(e) => {
        if (trazArquivo(e)) setPorCima(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPorCima(false);
      }}
      onDrop={(e) => {
        setPorCima(false);
        if (e.dataTransfer.files.length && !ocupado) acoes.soltar(time, modo, e.dataTransfer.files);
      }}
    >
      <span className="lg-modo">{nomeDoModo}</span>
      <button type="button" className="lg-caixa" disabled={ocupado} aria-label={t(T.quadro, { nome, modo: nomeDoModo, acao, estado })} onClick={() => acoes.escolher(time, modo)}>
        {vazio ? <IconeMais /> : <img src={logo[modo]} alt="" width={96} height={72} decoding="async" />}
        <span className="lg-acao">
          {!vazio && <IconeEnviar />}
          {acao}
        </span>
      </button>
      <small>{estado}</small>
      {daqui && (
        <button type="button" className="link lg-remover" disabled={ocupado} aria-label={t(T.removerDe, { modo: nomeDoModo, nome })} onClick={() => acoes.remover(time, modo)}>
          {t(T.remover)}
        </button>
      )}
    </div>
  );
}

/** O time que não está na planilha: escrito à mão, ou com o nome de antes. */
export const ForaDaPlanilha = ({ time, ocupado, aoApagar, children }: { time: TimeNaLista; ocupado: boolean; aoApagar: () => void; children?: ReactNode }) => {
  const t = useT();
  return (
    <div className="lg-fora">
      <p className="nota">{t(time.adicionado ? T.adicionado : T.mudouDeNome)}</p>
      <div className="lg-fora-acoes">
        {children}
        <Botao className="pe-ruim" disabled={ocupado} onClick={aoApagar}>
          {t(T.apagar)}
        </Botao>
      </div>
    </div>
  );
};
