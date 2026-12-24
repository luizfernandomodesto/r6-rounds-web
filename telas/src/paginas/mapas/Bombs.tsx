import { useId, useState } from 'react';
import { Trilho } from '../../componentes/Barras';
import { IconeChevron } from '../../componentes/Icones';
import { Par } from '../../componentes/Par';
import { Quadrados } from '../../componentes/Quadrados';
import { TabelaDeNumeros } from '../../componentes/TabelaDeNumeros';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { Grande } from '../inicio/Grande';
import { type BombDoLado, type ContasDoMapa, MINIMO_DE_ROUNDS_DO_BOMB } from './contas';

function Destaque({ tipo, bomb }: { tipo: 'bom' | 'ruim'; bomb: BombDoLado }) {
  const t = useT();
  const { linha, lado, resultados } = bomb;
  return (
    <div className={`dq ${tipo}`}>
      <span className="dq-rot">{t(tipo === 'bom' ? T.melhorBomb : T.piorBomb)}</span>
      {/* o lado vai no nome: o melhor e o pior podem ser o mesmo bomb, um de cada lado */}
      <strong>
        {linha.nome}, {t(lado === 'atk' ? I.atq : I.def)}
      </strong>
      <span className="dq-lado">{t(I.deRounds, { w: linha.w, n: linha.rounds })}</span>
      <b>
        <Grande valor={linha.winPct} />
      </b>
      <Quadrados resultados={resultados} />
    </div>
  );
}

function Barra({ bomb }: { bomb: BombDoLado }) {
  const t = useT();
  const { lingua } = useLingua();
  const { linha, lado } = bomb;
  return (
    <span className={`bb ${lado}`}>
      <span className="bb-rot">{t(lado === 'atk' ? I.atq : I.def)}</span>
      <Trilho valor={linha.winPct} cor={lado} />
      <b>{linha.rounds ? porCento(linha.winPct, 0, lingua) : ''}</b>
      <small>
        <Par ganhos={linha.w} perdidos={linha.l} />
      </small>
    </span>
  );
}

/** Melhor e pior bomb com um quadradinho por round; todos os bombs (e os jogadores de cada um) a um toque. */
export function Bombs({ contas }: { contas: ContasDoMapa }) {
  const t = useT();
  const id = `bombs${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { bombs, destaques, semBomb } = contas;
  const [aberto, setAberto] = useState('');
  const comRounds = bombs.some((b) => b.atk.linha.rounds + b.def.linha.rounds > 0);
  return (
    <section className="cartao g-bombs">
      <div className="cab">
        <h2>{t(T.bombs)}</h2>
        <p className="legenda">
          <span className="atk">{t(I.ataque)}</span>
          <span className="def">{t(I.defesa)}</span>
        </p>
      </div>
      {!comRounds ? (
        <p className="sem-grafico">{t(T.semBombs)}</p>
      ) : (
        <>
          {destaques.melhor ? (
            <div className="destaques">
              <Destaque tipo="bom" bomb={destaques.melhor} />
              {destaques.pior && <Destaque tipo="ruim" bomb={destaques.pior} />}
            </div>
          ) : (
            <p className="sem-grafico">{t(T.poucosNoBomb, { n: MINIMO_DE_ROUNDS_DO_BOMB })}</p>
          )}
          <input type="checkbox" className="dobra-cx" id={id} />
          <label className="botao suave so-cel abre" htmlFor={id}>
            {t(T.todosOsBombs)}
            <IconeChevron />
          </label>
          <div className="dobra-corpo">
            <ul className="bombs">
              <li className="cabecalho" aria-hidden="true">
                <span>{t(T.bomb)}</span>
                <span>{t(I.ataque)}</span>
                <span>{t(I.defesa)}</span>
              </li>
              {bombs.map((b) => {
                const rounds = b.atk.linha.rounds + b.def.linha.rounds;
                const fora = (b.atk.linha.naoContados ?? 0) + (b.def.linha.naoContados ?? 0);
                return (
                  <li key={b.bomb}>
                    <span className="b-nome">
                      {rounds > 0 ? (
                        <button type="button" className="link-linha" aria-expanded={aberto === b.bomb} onClick={() => setAberto(aberto === b.bomb ? '' : b.bomb)}>
                          {b.nome}
                        </button>
                      ) : (
                        <strong>{b.nome}</strong>
                      )}
                      <span>{t(T.rounds, { n: rounds })}</span>
                    </span>
                    <Barra bomb={b.atk} />
                    <Barra bomb={b.def} />
                    {fora > 0 && <span className="nota b-nota">{t(T.foraDaPlanilha, { n: fora })}</span>}
                    {aberto === b.bomb && (
                      <div className="b-mais">
                        {[b.atk, b.def]
                          .filter((x) => x.linha.rounds > 0)
                          .map((x) => (
                            <div key={x.lado}>
                              <h3 className={`lado-tag ${x.lado}`}>{t(x.lado === 'atk' ? I.ataque : I.defesa)}</h3>
                              <Quadrados resultados={x.resultados} />
                              <TabelaDeNumeros jogadores={x.linha.jogadores} geral={x.linha.geral} />
                            </div>
                          ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {semBomb > 0 && <p className="nota">{t(T.semBomb, { n: semBomb })}</p>}
          </div>
        </>
      )}
    </section>
  );
}
