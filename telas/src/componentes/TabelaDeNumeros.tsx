import type { JogadorENumeros, NumerosDoJogador } from '../../../shared/painel/src/index.ts';
import { numero } from '../nucleo/formatos';
import { useLingua, useT } from '../nucleo/lingua';
import { mapas as T } from '../textos/mapas';

/** OPK, OPD, kills, mortes, K/D e objetivos de cada jogador num grupo de rounds (um bomb, uma strat), como na planilha. */
export function TabelaDeNumeros({ jogadores, geral }: { jogadores: readonly JogadorENumeros[]; geral: NumerosDoJogador }) {
  const t = useT();
  const { lingua } = useLingua();
  const colunas = [T.kills, T.mortes, T.kd, T.opk, T.opd, T.objetivo];
  const linha = (n: NumerosDoJogador) => [n.kills, n.mortes, numero(n.kd, 2, lingua), n.opk, n.opd, n.objetivos];
  return (
    <div className="rolagem">
      <table className="strats numeros">
        <thead>
          <tr>
            <th scope="col">{t(T.jogador)}</th>
            {colunas.map((c) => (
              <th key={c.en} scope="col" className="n">
                {t(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {jogadores.map((j) => (
            <tr key={j.jogador}>
              <th scope="row">{j.jogador}</th>
              {linha(j).map((v, i) => (
                <td key={i} className="n">
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{t(T.time)}</th>
            {linha(geral).map((v, i) => (
              <td key={i} className="n">
                {v}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
