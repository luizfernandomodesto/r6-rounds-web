import { type ReactNode, useState } from 'react';
import { classes } from './classes';
import { IconeChevron } from './Icones';
import { ordenarLinhas, proximoSentido, type Sentido } from './ordem';

export interface Coluna<L> {
  id: string;
  titulo: string;
  /** Colunas seguidas do mesmo grupo ganham um título em cima. */
  grupo?: { id: string; nome: string };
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
  const temGrupos = colunas.some((c) => c.grupo);
  const temPe = colunas.some((c) => c.pe !== undefined);
  const grupos: { id: string; nome: string; n: number }[] = [];
  for (const c of colunas.slice(1)) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.id === c.grupo?.id) ultimo.n++;
    else grupos.push({ id: c.grupo?.id ?? '', nome: c.grupo?.nome ?? '', n: 1 });
  }
  const classeDa = (c: Coluna<L>) => classes(c.grupo && `g-${c.grupo.id}`, c.classe) || undefined;
  return (
    <div className="rolagem" tabIndex={0} role="region" aria-label={rotulo}>
      <table className={classes(classe ?? 'mapas')}>
        <thead>
          {temGrupos && (
            <tr className="grupos">
              <td />
              {grupos.map((g, i) => (
                <th key={`${g.id}-${i}`} scope="colgroup" colSpan={g.n}>
                  {g.nome}
                </th>
              ))}
            </tr>
          )}
          <tr>
            {colunas.map((c, i) => (
              <th key={c.id} scope="col" className={i === 0 ? 'c-mapa' : classeDa(c)} aria-sort={ordem.id === c.id ? ordem.sentido : undefined}>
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
                  <td key={c.id} className={classeDa(c)}>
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
                  <td key={c.id} className={classeDa(c)}>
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
