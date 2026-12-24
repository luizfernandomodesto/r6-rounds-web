import { Fragment, useState } from 'react';
import type { PainelOperadores } from '../../../shared/painel/src/analises/index.ts';
import { numero, porCento } from '../nucleo/formatos';
import { useLingua, useT } from '../nucleo/lingua';
import { operadores as T } from '../textos/operadores';
import { Trilho } from './Barras';
import { Botao } from './Botao';
import { classes } from './classes';

/** Para o winrate de um operador ganhar cor, tem que ter pelo menos estes rounds. */
export const MINIMO_PARA_A_COR = 6;
const ANTES = 5;

/** O quadradinho com a sigla (não usamos o ícone oficial de ninguém). */
export const Sigla = ({ operador, lado }: { operador: string; lado?: 'atk' | 'def' }) => (
  <span className={classes('op-ic', lado)} aria-hidden="true">
    {operador.slice(0, 2).toUpperCase()}
  </span>
);

/** Operadores usados no ataque e na defesa, do mais usado ao menos. Sem a coluna OP, diz que não há dados. */
export function Operadores({ painel, lado }: { painel: PainelOperadores; lado?: 'atk' | 'def' | '' }) {
  const t = useT();
  const { lingua } = useLingua();
  const [tudo, setTudo] = useState(false);
  const [aberto, setAberto] = useState('');
  const lados = (['atk', 'def'] as const).filter((l) => !lado || l === lado);
  const linhas = lados.reduce((s, l) => s + painel[l].linhas.length, 0);
  if (linhas === 0) return <p className="sem-grafico">{t(T.semDados)}</p>;
  const sobra = lados.some((l) => painel[l].linhas.length > ANTES);
  return (
    <>
      <div className={classes('ops-dois', lados.length === 1 && 'um')}>
        {lados.map((l) => (
          <div key={l} className={`op-${l}`}>
            <h3 className={`lado-tag ${l}`}>{t(T[l])}</h3>
            {painel[l].linhas.length === 0 ? (
              <p className="sem-grafico">{t(T.semDados)}</p>
            ) : (
              <>
                <table className="strats ops">
                  <thead>
                    <tr>
                      <th scope="col">{t(T.operador)}</th>
                      <th scope="col" className="n">
                        {t(T.rounds)}
                      </th>
                      <th scope="col" className="p">
                        {t(T.winrate)}
                      </th>
                      <th scope="col" className="n">
                        {t(T.kd)}
                      </th>
                      <th scope="col" className="n c-fd">
                        {t(T.opk)}
                      </th>
                      <th scope="col" className="n c-fd">
                        {t(T.opd)}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {painel[l].linhas.slice(0, tudo ? undefined : ANTES).map((x) => {
                      const cor = x.w + x.l >= MINIMO_PARA_A_COR ? (x.winrate >= 0.5 ? 'bom' : 'ruim') : undefined;
                      const chave = `${l}-${x.operador}`;
                      const comDetalhe = aberto === chave;
                      return (
                        <Fragment key={x.operador}>
                        <tr>
                          <th scope="row">
                            {/* no celular as colunas OPK e OPD somem: o toque no operador as mostra */}
                            <button type="button" className="op-bt" aria-expanded={comDetalhe} onClick={() => setAberto(comDetalhe ? '' : chave)}>
                              <Sigla operador={x.operador} lado={l} />
                              {x.operador.toUpperCase()}
                            </button>
                          </th>
                          <td className="n">{x.rounds}</td>
                          <td className="p">
                            <span className="celula-barra">
                              <Trilho valor={x.winrate} cor={cor} />
                              <b className={cor}>{x.w + x.l ? porCento(x.winrate, 0, lingua) : ''}</b>
                            </span>
                          </td>
                          <td className="n">{numero(x.kd, 2, lingua)}</td>
                          <td className="n c-fd">{x.opk}</td>
                          <td className="n c-fd">{x.opd}</td>
                        </tr>
                        {comDetalhe && (
                          <tr className="op-mais">
                            <td colSpan={4}>
                              {t(T.opk)} {x.opk}, {t(T.opd)} {x.opd}
                            </td>
                          </tr>
                        )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
                {painel[l].comOperador < painel[l].rounds && <p className="nota">{t(T.deRounds, { n: painel[l].comOperador, total: painel[l].rounds })}</p>}
              </>
            )}
          </div>
        ))}
      </div>
      {sobra && (
        <Botao className="suave abre-tudo" aria-expanded={tudo} onClick={() => setTudo((a) => !a)}>
          {tudo ? t(T.menos) : t(T.todos, { n: Math.max(...lados.map((l) => painel[l].linhas.length)) })}
        </Botao>
      )}
    </>
  );
}
