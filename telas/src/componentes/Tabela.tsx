import { type ReactNode, useState } from 'react';
import { classes } from './classes';
import { IconeChevron } from './Icones';
import { ordenarLinhas, proximoSentido, type Sentido } from './ordem';

export interface Coluna<L> {
  id: string;
  titulo: string;
  valor: (l: L) => number | string;
  celula: (l: L) => ReactNode;
  /** A célula da linha de total. */
  pe?: ReactNode;
  classe?: string;
}

interface Props<L> {
  /** A primeira coluna é o nome da linha e fica parada quando a tabela rola para o lado. */
  colunas: readonly Coluna<L>[];
  linhas: readonly L[];
  chave: (l: L) => string | number;
  /** Nome da tabela para leitor de tela (e da área que rola). */
  rotulo: string;
  inicial: { id: string; sentido: Sentido };
  classe?: string;
}

/** Tabela com a primeira coluna fixa; tocar no título ordena. */
export function Tabela<L>({ colunas, linhas, chave, rotulo, inicial, classe }: Props<L>) {
  const [ordem, setOrdem] = useState(inicial);
  const coluna = colunas.find((c) => c.id === ordem.id) ?? colunas[0]!;
  const ordenadas = ordenarLinhas(linhas, coluna.valor, ordem.sentido);
  const temPe = colunas.some((c) => c.pe !== undefined);
  return (
    <div className="rolagem" tabIndex={0} role="region" aria-label={rotulo}>
      <table className={classes(classe ?? 'mapas')}>
        <thead>
          <tr>
            {colunas.map((c, i) => (
              <th key={c.id} scope="col" className={i === 0 ? 'c-mapa' : c.classe} aria-sort={ordem.id === c.id ? ordem.sentido : undefined}>
                <button type="button" onClick={() => setOrdem({ id: c.id, sentido: proximoSentido(ordem, c.id, i === 0) })}>
                  {c.titulo}
                  <IconeChevron />
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ordenadas.map((l) => (
            <tr key={chave(l)}>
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
          ))}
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
