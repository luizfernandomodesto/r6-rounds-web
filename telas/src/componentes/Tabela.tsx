import { Fragment, type ReactNode, useState } from 'react';
import { classes } from './classes';
import { type Conversao, TituloExplicado } from './TituloExplicado';
import { IconeChevron } from './Icones';
import { type Ordem, ordenarLinhas, proximoSentido } from './ordem';

export interface Coluna<L> {
  id: string;
  titulo: string;
  /** O nome para leitor de tela, quando o título na tela depende do grupo em cima dele ("Attack Win %"). */
  nome?: string;
  valor: (l: L) => number | string;
  celula: (l: L) => ReactNode;
  /** A célula da linha de total. */
  pe?: ReactNode;
  classe?: string;
  /** Uma das contas do OPK: o título ganha o balão que a explica. */
  conta?: Conversao | undefined;
  /** Coluna de texto: o primeiro toque ordena de A a Z (a primeira coluna já é assim). */
  texto?: boolean;
}

interface Props<L> {
  /** A primeira coluna é o nome da linha e fica parada quando a tabela rola para o lado. */
  colunas: readonly Coluna<L>[];
  linhas: readonly L[];
  chave: (l: L) => string | number;
  /** Nome da tabela para leitor de tela (e da área que rola). */
  rotulo: string;
  inicial: Ordem;
  /** Quando a página guarda a ordem (no endereço), ela vem daqui; sem isto, a tabela guarda a dela. */
  ordem?: Ordem;
  aoOrdenar?: (o: Ordem) => void;
  classe?: string;
  /** Só as primeiras linhas, já na ordem escolhida. */
  ate?: number;
  /** A chave de uma linha que aparece sempre: fora das primeiras, ela vem antes de todas. */
  fixa?: string | number;
  /** Uma linha em cima dos títulos: os nomes dos grupos de colunas. */
  cabeca?: ReactNode;
  /** O que aparece embaixo de uma linha aberta (null = fechada). */
  detalhe?: (l: L) => ReactNode;
}

/** Tabela com a primeira coluna fixa; tocar no título ordena. */
export function Tabela<L>({ colunas, linhas, chave, rotulo, inicial, ordem: daPagina, aoOrdenar, classe, ate, fixa, cabeca, detalhe }: Props<L>) {
  const [propria, setPropria] = useState(inicial);
  const pedida = daPagina ?? propria;
  // a coluna da ordem pode ter saído (o lado mudou): vale a ordem do começo
  const ordem = colunas.some((c) => c.id === pedida.id) ? pedida : inicial;
  const setOrdem = aoOrdenar ?? setPropria;
  const coluna = colunas.find((c) => c.id === ordem.id) ?? colunas[0]!;
  const ordenadas = ordenarLinhas(linhas, coluna.valor, ordem.sentido);
  const primeiras = ordenadas.slice(0, ate);
  const deFora = ate === undefined || fixa === undefined ? undefined : ordenadas.slice(ate).find((l) => chave(l) === fixa);
  const temPe = colunas.some((c) => c.pe !== undefined);
  return (
    <div className="rolagem" tabIndex={0} role="region" aria-label={rotulo}>
      <table className={classes(classe ?? 'mapas')}>
        <thead>
          {cabeca}
          <tr>
            {colunas.map((c, i) => {
              const ordenar = () => setOrdem({ id: c.id, sentido: proximoSentido(ordem, c.id, c.texto ?? i === 0) });
              return (
                <th key={c.id} scope="col" className={i === 0 ? 'c-mapa' : c.classe} aria-sort={ordem.id === c.id ? ordem.sentido : undefined}>
                  {c.conta ? (
                    <TituloExplicado qual={c.conta} aoOrdenar={ordenar} />
                  ) : (
                    <button type="button" aria-label={c.nome} onClick={ordenar}>
                      {c.titulo}
                      <IconeChevron />
                    </button>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {(deFora ? [deFora, ...primeiras] : primeiras).map((l) => {
            const aberto = detalhe?.(l);
            return (
              <Fragment key={chave(l)}>
                <tr className={aberto ? 'aberta' : undefined}>
                  {colunas.map((c, i) =>
                    i === 0 ? (
                      <th key={c.id} scope="row">
                        {c.celula(l)}
                      </th>
                    ) : (
                      <td key={c.id} className={c.classe}>
                        {c.celula(l)}
                      </td>
                    ),
                  )}
                </tr>
                {aberto && (
                  <tr className="detalhe">
                    <td colSpan={colunas.length}>{aberto}</td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
        {temPe && (
          <tfoot>
            <tr>
              {colunas.map((c, i) =>
                i === 0 ? (
                  <th key={c.id} scope="row">
                    {c.pe}
                  </th>
                ) : (
                  <td key={c.id} className={c.classe}>
                    {c.pe}
                  </td>
                ),
              )}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
