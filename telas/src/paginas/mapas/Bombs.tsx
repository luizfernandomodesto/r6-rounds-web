import { type MouseEvent, useId, useState } from 'react';
import { flushSync } from 'react-dom';
import { Trilho } from '../../componentes/Barras';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeChevron } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { escreverOrdem, lerOrdem, type Ordem, proximaOrdem } from '../../componentes/ordem';
import { Par } from '../../componentes/Par';
import { Quadrados } from '../../componentes/Quadrados';
import { TabelaDeNumeros } from '../../componentes/TabelaDeNumeros';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useVeAvisos } from '../../nucleo/sessao';
import { useFiltroDaPagina } from '../../nucleo/useFiltros';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { vods as V } from '../../textos/vods';
import { Grande } from '../inicio/Grande';
import { type BombDoLado, type BombNosDoisLados, type ContasDosMapas, decididos, MINIMO_DE_ROUNDS_DO_BOMB, ordenarBombs, roundsDoBomb, SETAS_DOS_BOMBS, type SetaDosBombs } from './contas';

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

/** Um lado do bomb. Sem nenhum round com W ou L não há porcentagem: um traço, como nas outras telas. */
function Barra({ bomb }: { bomb: BombDoLado }) {
  const t = useT();
  const { lingua } = useLingua();
  const { linha, lado } = bomb;
  const tem = decididos(linha) > 0;
  return (
    <span className={`bb ${lado}`}>
      <span className="bb-rot">{t(lado === 'atk' ? I.atq : I.def)}</span>
      {tem ? <Trilho valor={linha.winPctDecididos} cor={lado} /> : <span className="trilho" />}
      <b>{tem ? porCento(linha.winPctDecididos, 0, lingua) : '-'}</b>
      <small>{tem && <Par ganhos={linha.w} perdidos={linha.l} />}</small>
    </span>
  );
}

const TITULO = { mapa: V.mapa, bomb: T.bomb, atk: I.ataque, def: I.defesa } as const;

const porNome = (id: SetaDosBombs) => id === 'mapa' || id === 'bomb';

/**
 * Os títulos das colunas, com a seta da VODs: o primeiro toque ordena (de A a Z, ou o maior winrate daquele lado em cima), o segundo inverte e
 * o terceiro volta à ordem do começo. Em cada lado, o nome fica no começo da barra e "Winrate", com a seta, em cima da porcentagem, para se
 * ver que é ela que ordena; o botão é a coluna inteira.
 */
function Titulos({ setas, ordem, aoOrdenar }: { setas: readonly SetaDosBombs[]; ordem: Ordem | null; aoOrdenar: (o: Ordem | null) => void }) {
  const t = useT();
  const nomeDo = (id: SetaDosBombs, sentido: Ordem['sentido']) => t(porNome(id) ? (sentido === 'ascending' ? V.aZ : V.zA) : sentido === 'descending' ? T.maiorPrimeiro : T.menorPrimeiro);
  return (
    <div className="b-titulos" role="group" aria-label={t(V.ordem)}>
      {setas.map((id) => {
        const sentido = ordem?.id === id ? ordem.sentido : undefined;
        const nome = porNome(id) ? t(TITULO[id]) : `${t(TITULO[id])} ${t(I.winrate)}`;
        return (
          <div key={id} className={`col-titulo ct-${id}`}>
            <button type="button" className={sentido} aria-label={sentido && `${nome}, ${nomeDo(id, sentido)}`} onClick={() => aoOrdenar(proximaOrdem(ordem, id, porNome(id)))}>
              {porNome(id) ? (
                <>
                  <span>{nome}</span>
                  <IconeChevron />
                </>
              ) : (
                <>
                  <span className="b-lado">{t(TITULO[id])}</span>{' '}
                  <span className="b-win">
                    <span>{t(I.winrate)}</span>
                    <IconeChevron />
                  </span>
                </>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}

const foraDasContas = (b: BombNosDoisLados): number => (b.atk.linha.naoContados ?? 0) + (b.def.linha.naoContados ?? 0);

/** Antes de abrir algo aqui, guarda a altura da foto do cartão ao lado: enquanto houver algo aberto, ela fica desse tamanho (`--capa`, no css). */
function guardarACapa(dentro: Element) {
  const grade = dentro.closest<HTMLElement>('.g-mapa');
  const capa = grade?.querySelector('.capa');
  if (grade && capa) grade.style.setProperty('--capa', `${capa.clientHeight}px`);
}

/**
 * O melhor e o pior bomb de cada lado, com um quadradinho por round: o ataque à esquerda e a defesa à direita, em cima das colunas
 * deles. Embaixo os bombs, cada um com a foto do mapa, e os jogadores de cada um a um toque. Com um mapa, todos os dele (no celular, num
 * botão); com mais de um, os mais jogados primeiro, com o nome do mapa, e os outros num botão. O título de cada coluna muda a ordem, que
 * fica no endereço.
 */
export function Bombs({ contas, um }: { contas: ContasDosMapas; um: boolean }) {
  const t = useT();
  const id = `bombs${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const veAvisos = useVeAvisos();
  const veJogadores = useVisao().ve(um ? 'mapas.bombsJogadores' : 'geral.bombsJogadores');
  const { destaques, semBomb } = contas;
  // o bomb que a planilha deixa zerado só faz sentido com o aviso ao lado, que é do administrador
  const doMapa = contas.bombs.filter((b) => veAvisos || roundsDoBomb(b) > 0 || foraDasContas(b) === 0);
  // de vários mapas, o bomb sem nenhum round só faria volume
  const doComeco = um ? doMapa : doMapa.filter((b) => roundsDoBomb(b) + foraDasContas(b) > 0).sort((a, b) => roundsDoBomb(b) - roundsDoBomb(a));
  const [ordemPedida, mudarOrdem] = useFiltroDaPagina('ord');
  const setas = SETAS_DOS_BOMBS[um ? 'um' : 'varios'];
  const ordem = lerOrdem(ordemPedida, setas, null);
  const bombs = ordem ? ordenarBombs(doComeco, ordem) : doComeco;
  const [aberto, setAberto] = useState('');
  const [tudo, setTudo] = useState(false);
  const comRounds = bombs.some((b) => roundsDoBomb(b) > 0);
  const abreJogadores = (chave: string, { currentTarget }: MouseEvent<HTMLButtonElement>) => {
    if (!tudo && !aberto) guardarACapa(currentTarget);
    setAberto(aberto === chave ? '' : chave);
  };
  // o botão fica no fim da lista: ao fechar, a tela vai com ele; senão a pessoa cairia lá embaixo, em outro quadro
  const abreOuFecha = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    if (!tudo && !aberto) guardarACapa(currentTarget);
    flushSync(() => {
      setTudo(!tudo);
      if (tudo) setAberto('');
    });
    if (tudo) currentTarget.scrollIntoView({ block: 'center' });
  };
  const lista = (
    <>
      <Titulos setas={setas} ordem={ordem} aoOrdenar={(o) => mudarOrdem(o ? escreverOrdem(o) : '')} />
      <ul className={classes('bombs', tudo && 'tudo')}>
        {bombs.map((b, i) => {
          const chave = `${b.mapa}|${b.bomb}`;
          const rounds = roundsDoBomb(b);
          const fora = foraDasContas(b);
          const quantos = t(T.rounds, { n: rounds });
          return (
            // o bomb aberto continua à vista em qualquer ordem
            <li key={chave} className={classes(!um && aberto !== chave && (i >= ANTES ? 'extra' : i >= ANTES_NO_CELULAR && 'extra-cel'))}>
              <Miniatura mapa={b.mapa} />
              <span className="b-nome">
                {rounds > 0 && veJogadores ? (
                  <button type="button" className="link-linha" aria-label={um ? undefined : `${b.nome}, ${b.mapa}`} aria-expanded={aberto === chave} onClick={(e) => abreJogadores(chave, e)}>
                    {b.nome}
                  </button>
                ) : (
                  <strong>{b.nome}</strong>
                )}
                <span>{um ? quantos : `${b.mapa}, ${quantos}`}</span>
              </span>
              <Barra bomb={b.atk} />
              <Barra bomb={b.def} />
              {veAvisos && fora > 0 && <span className="nota b-nota">{t(T.foraDaPlanilha, { n: fora })}</span>}
              {veJogadores && aberto === chave && (
                <div className="b-mais">
                  {[b.atk, b.def]
                    .filter((x) => x.linha.rounds > 0)
                    .map((x) => (
                      <div key={x.lado}>
                        <h3 className={`lado-tag ${x.lado}`}>{t(x.lado === 'atk' ? I.ataque : I.defesa)}</h3>
                        <Quadrados rounds={x.rounds} />
                        <TabelaDeNumeros jogadores={x.linha.jogadores} rounds={x.linha.rounds} roundsComKills={x.linha.roundsComKills} />
                      </div>
                    ))}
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
      {veAvisos && semBomb > 0 && <p className="nota">{t(T.semBomb, { n: semBomb })}</p>}
    </>
  );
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
                  {destaques[lado].melhor ? <Destaque tipo="bom" bomb={destaques[lado].melhor} um={um} /> : <p className="sem-grafico">{t(T.poucosNoBomb, { n: MINIMO_DE_ROUNDS_DO_BOMB })}</p>}
                  {destaques[lado].pior && <Destaque tipo="ruim" bomb={destaques[lado].pior} um={um} />}
                </div>
              ))}
            </div>
          ) : (
            <p className="sem-grafico">{t(T.poucosNoBomb, { n: MINIMO_DE_ROUNDS_DO_BOMB })}</p>
          )}
          {um ? (
            <>
              <input type="checkbox" className="dobra-cx" id={id} />
              <label className="botao suave so-cel abre" htmlFor={id}>
                {t(T.todosOsBombs)}
                <IconeChevron />
              </label>
              <div className="dobra-corpo">{lista}</div>
            </>
          ) : (
            <div className="b-lista">{lista}</div>
          )}
        </>
      )}
    </section>
  );
}
