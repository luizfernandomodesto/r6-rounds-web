import type { ReactNode } from 'react';
import { type ErroDaApi, textoDoErro } from '../nucleo/api';
import { useLingua, useT } from '../nucleo/lingua';
import { comum } from '../textos/comum';
import { Botao } from './Botao';
import { IconeAlerta, IconeAviso, IconeSemDados } from './Icones';

/** Aviso amarelo no alto da tela ("sem envio da planilha desde..."). */
export const Aviso = ({ children }: { children: ReactNode }) => (
  <div className="aviso" role="status">
    <IconeAviso />
    <p>{children}</p>
  </div>
);

/** Carregando: blocos vazios do mesmo tamanho dos cartões, pulsando de leve. */
export function Carregando({ texto }: { texto?: string }) {
  const t = useT();
  return (
    <div className="carregando" role="status">
      <span className="so-leitor">{texto ?? t(comum.carregando)}</span>
      <div className="osso alto" />
      <div className="ossos">
        <div className="osso" />
        <div className="osso" />
        <div className="osso" />
      </div>
      <div className="osso medio" />
    </div>
  );
}

/** No lugar do conteúdo: não há dados, a página não existe, a tela está em construção. */
export const Vazio = ({ titulo, children, acao, icone }: { titulo: string; children?: ReactNode; acao?: ReactNode; icone?: ReactNode }) => (
  <section className="cartao vazio">
    <span className="espera-ic" aria-hidden="true">
      {icone ?? <IconeSemDados />}
    </span>
    <h2>{titulo}</h2>
    {children && <p>{children}</p>}
    {acao && <div className="espera-bts">{acao}</div>}
  </section>
);

/** Erro: o que deu errado e, se der para tentar de novo, o botão. */
export function Erro({ titulo, erro, aoTentar }: { titulo?: string; erro: ErroDaApi; aoTentar?: () => void }) {
  const t = useT();
  const { lingua } = useLingua();
  return (
    <div className="erro" role="alert">
      <IconeAlerta />
      <p>
        {titulo && <strong>{titulo} </strong>}
        {textoDoErro(erro, lingua)}
      </p>
      {aoTentar && <Botao onClick={aoTentar}>{t(comum.tentarDeNovo)}</Botao>}
    </div>
  );
}
