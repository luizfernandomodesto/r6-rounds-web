import { useId, useState } from 'react';
import { Trilho } from '../../componentes/Barras';
import { IconeChevron } from '../../componentes/Icones';
import { Par } from '../../componentes/Par';
import { Quadrados } from '../../componentes/Quadrados';
import { TabelaDeNumeros } from '../../componentes/TabelaDeNumeros';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useVeAvisos } from '../../nucleo/sessao';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { Grande } from '../inicio/Grande';
import { type BombDoLado, type ContasDoMapa, MINIMO_DE_ROUNDS_DO_BOMB } from './contas';

const ROTULO = { atk: { bom: T.melhorAtk, ruim: T.piorAtk }, def: { bom: T.melhorDef, ruim: T.piorDef } } as const;

function Destaque({ tipo, bomb }: { tipo: 'bom' | 'ruim'; bomb: BombDoLado }) {
  const t = useT();
  const { linha, lado, resultados } = bomb;
  return (
    <div className={`dq ${tipo}`}>
      <span className="dq-rot">{t(ROTULO[lado][tipo])}</span>
      <strong>{linha.nome}</strong>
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

/**
 * O melhor e o pior bomb de cada lado, com um quadradinho por round: o ataque à esquerda e a defesa à direita, em cima das colunas
 * deles. Todos os bombs (e os jogadores de cada um) a um toque.
 */
export function Bombs({ contas }: { contas: ContasDoMapa }) {
  const t = useT();
  const id = `bombs${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const veAvisos = useVeAvisos();
  const veJogadores = useVisao().ve('mapas.bombsJogadores');
  const { destaques, semBomb } = contas;
  const foraDasContas = (b: ContasDoMapa['bombs'][number]) => (b.atk.linha.naoContados ?? 0) + (b.def.linha.naoContados ?? 0);
  const roundsDe = (b: ContasDoMapa['bombs'][number]) => b.atk.linha.rounds + b.def.linha.rounds;
  // o bomb que a planilha deixa zerado só faz sentido com o aviso ao lado, que é do administrador
  const bombs = contas.bombs.filter((b) => veAvisos || roundsDe(b) > 0 || foraDasContas(b) === 0);
  const [aberto, setAberto] = useState('');
  const comRounds = bombs.some((b) => roundsDe(b) > 0);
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
          {destaques.atk.melhor || destaques.def.melhor ? (
            <div className="destaques">
              {(['atk', 'def'] as const).map((lado) => (
                <div key={lado} className={lado}>
                  {destaques[lado].melhor ? <Destaque tipo="bom" bomb={destaques[lado].melhor} /> : <p className="sem-grafico">{t(T.poucosNoBomb, { n: MINIMO_DE_ROUNDS_DO_BOMB })}</p>}
                  {destaques[lado].pior && <Destaque tipo="ruim" bomb={destaques[lado].pior} />}
                </div>
              ))}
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
                const rounds = roundsDe(b);
                const fora = foraDasContas(b);
                return (
                  <li key={b.bomb}>
                    <span className="b-nome">
                      {rounds > 0 && veJogadores ? (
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
                    {veAvisos && fora > 0 && <span className="nota b-nota">{t(T.foraDaPlanilha, { n: fora })}</span>}
                    {veJogadores && aberto === b.bomb && (
                      <div className="b-mais">
                        {[b.atk, b.def]
                          .filter((x) => x.linha.rounds > 0)
                          .map((x) => (
                            <div key={x.lado}>
                              <h3 className={`lado-tag ${x.lado}`}>{t(x.lado === 'atk' ? I.ataque : I.defesa)}</h3>
                              <Quadrados resultados={x.resultados} />
                              <TabelaDeNumeros jogadores={x.linha.jogadores} rounds={x.linha.rounds} roundsComKills={x.linha.roundsComKills} />
                            </div>
                          ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {veAvisos && semBomb > 0 && <p className="nota">{t(T.semBomb, { n: semBomb })}</p>}
          </div>
        </>
      )}
    </section>
  );
}
