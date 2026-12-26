import { type MouseEvent, useId, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Lado } from '../../../../shared/painel/src/index.ts';
import { Trilho } from '../../componentes/Barras';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeChevron } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { escreverOrdem, lerOrdem, type Ordem, proximoSentido } from '../../componentes/ordem';
import { Par } from '../../componentes/Par';
import { Quadrados } from '../../componentes/Quadrados';
import { TabelaDeNumeros } from '../../componentes/TabelaDeNumeros';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useVeAvisos } from '../../nucleo/sessao';
import { useFiltroDaPagina } from '../../nucleo/useFiltros';
import { useVisao } from '../../nucleo/visao';
import { comum as C } from '../../textos/comum';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { vods as V } from '../../textos/vods';
import { Grande } from '../inicio/Grande';
import { type BombDoLado, bombsDaLista, type ContasDosMapas, decididos, MAIS_JOGADOS, MINIMO_DE_ROUNDS_DO_BOMB, ordenarBombs, roundsDoBomb, SETAS_DOS_BOMBS, type SetaDosBombs } from './contas';

/** Com mais de um mapa, quantos bombs aparecem antes do "todos" . */
const ANTES = 5;
const ANTES_NO_CELULAR = 3;

const ROTULO = { atk: { bom: T.melhorAtk, ruim: T.piorAtk }, def: { bom: T.melhorDef, ruim: T.piorDef } } as const;

function Destaque({ tipo, bomb, um }: { tipo: 'bom' | 'ruim'; bomb: BombDoLado; um: boolean }) {
  const t = useT();
  const { linha, lado, mapa, rounds: jogados } = bomb;
  const rounds = t(I.deRounds, { w: linha.w, n: decididos(linha) });
  return (
    <div className={`dq ${tipo}`}>
      <span className="dq-rot">{t(ROTULO[lado][tipo])}</span>
      <strong>{linha.nome}</strong>
      <span className="dq-lado">
        {um ? (
          rounds
        ) : (
          <>
            <span>
              {mapa}
              <i>, </i>
            </span>
            <span>{rounds}</span>
          </>
        )}
      </span>
      <b>
        <Grande valor={linha.winPctDecididos} />
      </b>
      <Quadrados rounds={jogados} />
    </div>
  );
}

/** O winrate do bomb: a barra, a porcentagem e os rounds ganhos e perdidos. Sem nenhum round com W ou L, um traço, como nas outras telas. */
function Winrate({ bomb: { linha, lado } }: { bomb: BombDoLado }) {
  const { lingua } = useLingua();
  const tem = decididos(linha) > 0;
  return (
    <>
      {tem ? <Trilho valor={linha.winPctDecididos} cor={lado} /> : <span className="trilho" />}
      <span className="b-win">
        <b>{tem ? porCento(linha.winPctDecididos, 0, lingua) : '-'}</b>
        <small>{tem && <Par ganhos={linha.w} perdidos={linha.l} />}</small>
      </span>
    </>
  );
}

const TITULO = { mapa: V.mapa, bomb: T.bomb, rounds: C.rounds, winrate: I.winrate } as const;
/** O que cada sentido quer dizer. */
const SENTIDO = {
  mapa: { ascending: V.aZ, descending: V.zA },
  bomb: { ascending: V.aZ, descending: V.zA },
  rounds: { ascending: T.menosRounds, descending: T.maisRounds },
  winrate: { ascending: T.menorPrimeiro, descending: T.maiorPrimeiro },
} as const;

/** Os títulos das colunas de um lado, com a seta da VODs: o primeiro toque ordena (de A a Z, ou o maior em cima), e o segundo inverte. */
function Titulos({ setas, ordem, aoOrdenar }: { setas: readonly SetaDosBombs[]; ordem: Ordem; aoOrdenar: (o: Ordem) => void }) {
  const t = useT();
  return (
    <div className="b-titulos" role="group" aria-label={t(V.ordem)}>
      {setas.map((id) => {
        const sentido = ordem.id === id ? ordem.sentido : undefined;
        return (
          <div key={id} className={`col-titulo ct-${id}`}>
            <button
              type="button"
              className={sentido}
              aria-label={sentido && `${t(TITULO[id])}, ${t(SENTIDO[id][sentido])}`}
              onClick={() => aoOrdenar({ id, sentido: proximoSentido(ordem, id, id === 'mapa' || id === 'bomb') })}
            >
              <span>{t(TITULO[id])}</span>
              <IconeChevron />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/** Antes de abrir algo num dos lados, guarda a altura da foto do cartão ao lado: enquanto houver algo aberto, ela fica desse tamanho (`--capa`, no css). */
function guardarACapa(dentro: Element) {
  if (dentro.closest('.g-bombs')?.querySelector('[aria-expanded="true"]')) return;
  const grade = dentro.closest<HTMLElement>('.g-mapa');
  const capa = grade?.querySelector('.capa');
  if (grade && capa) grade.style.setProperty('--capa', `${capa.clientHeight}px`);
}

/** A ordem de cada lista no endereço, com os nomes da aba Strats: ordenar uma não mexe na outra. */
const ORDEM = { atk: 'ord', def: 'ordd' } as const;

/**
 * Os bombs de um lado: a ordem, o bomb aberto (com os jogadores dele neste lado) e o botão de ver todos são só desta lista. Com mais de um
 * mapa, aparecem os primeiros, com o nome do mapa, e os outros ficam no botão.
 */
function Lista({ lado, bombs: doLado, um }: { lado: Lado; bombs: readonly BombDoLado[]; um: boolean }) {
  const t = useT();
  const veAvisos = useVeAvisos();
  const veJogadores = useVisao().ve(um ? 'mapas.bombsJogadores' : 'geral.bombsJogadores');
  const [ordemPedida, mudarOrdem] = useFiltroDaPagina(ORDEM[lado]);
  const setas = SETAS_DOS_BOMBS[um ? 'um' : 'varios'];
  const ordem = lerOrdem(ordemPedida, setas, MAIS_JOGADOS);
  const bombs = ordenarBombs(doLado, ordem);
  const [aberto, setAberto] = useState('');
  const [tudo, setTudo] = useState(false);
  const abreJogadores = (chave: string, { currentTarget }: MouseEvent<HTMLButtonElement>) => {
    guardarACapa(currentTarget);
    setAberto(aberto === chave ? '' : chave);
  };
  // o botão fica no fim da lista: ao fechar, a tela vai com ele; senão a pessoa cairia lá embaixo, em outro quadro
  const abreOuFecha = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    guardarACapa(currentTarget);
    flushSync(() => {
      setTudo(!tudo);
      if (tudo) setAberto('');
    });
    if (tudo) currentTarget.scrollIntoView({ block: 'center' });
  };
  if (bombs.length === 0) return <p className="sem-grafico">{t(T.semBombs)}</p>;
  return (
    <>
      <Titulos setas={setas} ordem={ordem} aoOrdenar={(o) => mudarOrdem(escreverOrdem(o) === escreverOrdem(MAIS_JOGADOS) ? '' : escreverOrdem(o))} />
      <ul className={classes('bombs', tudo && 'tudo')}>
        {bombs.map((b, i) => {
          const { linha, mapa } = b;
          const chave = `${mapa}|${linha.bomb}`;
          // com outro filtro, o bomb aberto pode ficar sem nenhum round: não há o que mostrar, nem botão para fechar
          const abre = linha.rounds > 0 && veJogadores;
          const estaAberto = abre && aberto === chave;
          return (
            // o bomb aberto continua à vista em qualquer ordem
            <li key={chave} className={classes(!um && !estaAberto && (i >= ANTES ? 'extra' : i >= ANTES_NO_CELULAR && 'extra-cel'))}>
              <Miniatura mapa={mapa} />
              <span className="b-nome">
                {abre ? (
                  <button type="button" className="link-linha" aria-label={um ? undefined : `${linha.nome}, ${mapa}`} aria-expanded={estaAberto} onClick={(e) => abreJogadores(chave, e)}>
                    {linha.nome}
                  </button>
                ) : (
                  <strong>{linha.nome}</strong>
                )}
                {!um && <span>{mapa}</span>}
              </span>
              <span className="b-rounds">{linha.rounds}</span>
              <Winrate bomb={b} />
              {linha.naoContados !== undefined && linha.naoContados > 0 && veAvisos && <span className="nota b-nota">{t(T.foraDaPlanilha, { n: linha.naoContados })}</span>}
              {estaAberto && (
                <div className="b-mais">
                  <Quadrados rounds={b.rounds} />
                  <TabelaDeNumeros jogadores={linha.jogadores} rounds={linha.rounds} roundsComKills={linha.roundsComKills} quadro="bombs" />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!um && bombs.length > ANTES_NO_CELULAR && (
        <div className="rk-pe">
          <Botao className={bombs.length <= ANTES ? 'so-cel' : undefined} aria-expanded={tudo} onClick={abreOuFecha}>
            {tudo ? t(T.menosBombs) : t(T.osNBombs, { n: bombs.length })}
          </Botao>
        </div>
      )}
    </>
  );
}

/** Um lado inteiro: o melhor e o pior bomb e, embaixo, a lista. Com um mapa, os bombs todos dele; no celular, num botão. */
function UmLado({ lado, contas, um }: { lado: Lado; contas: ContasDosMapas; um: boolean }) {
  const t = useT();
  const id = `bombs${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const veAvisos = useVeAvisos();
  const { atk, def } = contas.destaques;
  const { melhor, pior } = contas.destaques[lado];
  const nome = t(lado === 'atk' ? I.ataque : I.defesa);
  const lista = <Lista lado={lado} bombs={bombsDaLista(contas.bombs, lado, um, veAvisos)} um={um} />;
  return (
    <section className={`b-lado ${lado}`} aria-label={nome}>
      <h3 className={`lado-tag ${lado}`}>{nome}</h3>
      {(atk.melhor || def.melhor) && (
        <div className="destaques">
          {melhor ? <Destaque tipo="bom" bomb={melhor} um={um} /> : <p className="sem-grafico">{t(T.poucosNoBomb, { n: MINIMO_DE_ROUNDS_DO_BOMB })}</p>}
          {pior && <Destaque tipo="ruim" bomb={pior} um={um} />}
        </div>
      )}
      {um && (
        <>
          <input type="checkbox" className="dobra-cx" id={id} />
          <label className="botao suave so-cel abre" htmlFor={id}>
            {t(T.todosOsBombs)}
            <IconeChevron />
          </label>
        </>
      )}
      <div className={classes('b-lista', um && 'dobra-corpo')}>{lista}</div>
    </section>
  );
}

/** O ataque à esquerda e a defesa à direita, cada um com a sua lista: o que se ordena, abre ou mostra num lado não mexe no outro (pedido do analista). */
export function Bombs({ contas, um }: { contas: ContasDosMapas; um: boolean }) {
  const t = useT();
  const veAvisos = useVeAvisos();
  const { bombs, destaques, semBomb } = contas;
  return (
    <section className="cartao g-bombs">
      <div className="cab">
        <h2>{t(T.bombs)}</h2>
      </div>
      {!bombs.some((b) => roundsDoBomb(b) > 0) ? (
        <p className="sem-grafico">{t(T.semBombs)}</p>
      ) : (
        <>
          {!destaques.atk.melhor && !destaques.def.melhor && <p className="sem-grafico">{t(T.poucosNoBomb, { n: MINIMO_DE_ROUNDS_DO_BOMB })}</p>}
          <div className="b-lados">
            <UmLado lado="atk" contas={contas} um={um} />
            <UmLado lado="def" contas={contas} um={um} />
          </div>
          {veAvisos && semBomb > 0 && <p className="nota">{t(T.semBomb, { n: semBomb })}</p>}
        </>
      )}
    </section>
  );
}
