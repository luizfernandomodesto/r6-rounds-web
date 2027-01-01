/** As linhas da lista de rounds, como no desenho: no computador uma tabela, no celular um cartão baixo. */
import type { MouseEvent } from 'react';
import { linkSeguro } from '../../../../shared/colunas';
import { bombCurto, type Dados, formatarDia, formatarRelogio, type Lado, type Resultado, type Round } from '../../../../shared/painel/src/index.ts';
import { AvatarDoJogador } from '../../componentes/Avatar';
import { classes } from '../../componentes/classes';
import { IconePlay } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { useT } from '../../nucleo/lingua';
import { useTeamDisplayName } from '../../nucleo/logos';
import { cliqueDeDentro } from '../../nucleo/rota';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { rounds as T } from '../../textos/rounds';
import { LinkDoVideo } from '../../video/LinkDoVideo';
import { StratComSeta } from './StratComSeta';

/** O que aparece no lugar do que a planilha não tem. */
export const SEM = '\u2013';

export function Res({ resultado }: { resultado: Resultado | null }) {
  const t = useT();
  if (!resultado) return <span className="vazio">{SEM}</span>;
  return (
    <span className={`res res-${resultado}`}>
      <span className="so-leitor">{t(resultado === 'W' ? I.vitoria : I.derrota)}</span>
      <span aria-hidden="true">{t(resultado === 'W' ? I.letraW : I.letraL)}</span>
    </span>
  );
}

export function LadoTag({ lado }: { lado: Lado | null }) {
  const t = useT();
  if (!lado) return <span className="vazio">{SEM}</span>;
  return <span className={`lado-tag ${lado}`}>{t(lado === 'atk' ? I.ataque : I.defesa)}</span>;
}

/** O botão do vídeo. Sem link que abra, não aparece. */
export function Ver({ url, rotulo }: { url: string; rotulo: string }) {
  const t = useT();
  const seguro = linkSeguro(url);
  if (!seguro) return null;
  return (
    <LinkDoVideo className="ver" url={seguro} aria-label={rotulo}>
      <IconePlay />
      <span>{t(T.assistir)}</span>
    </LinkDoVideo>
  );
}

/** O link que abre o round: cobre a linha inteira (o botão do vídeo fica por cima). */
function Abrir({ para, rotulo, aoAbrir, children }: { para: string; rotulo: string; aoAbrir: (para: string) => void; children: string }) {
  const { ve } = useVisao();
  if (!ve('round')) return <>{children}</>;
  return (
    <a
      className="abre-round"
      href={para}
      aria-label={rotulo}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        if (!cliqueDeDentro(e)) return;
        e.preventDefault();
        aoAbrir(para);
      }}
    >
      {children}
    </a>
  );
}

function Mapa({ r, para, aoAbrir }: { r: Round; para: string; aoAbrir: (para: string) => void }) {
  const t = useT();
  const n = r.numero ?? '?';
  return (
    <span className="c-map">
      <Miniatura mapa={r.mapa} />
      <span className="nome">
        <strong>
          <Abrir para={para} aoAbrir={aoAbrir} rotulo={t(T.abrirRound, { mapa: r.mapa, n, dia: formatarDia(r.dia) })}>
            {r.mapa}
          </Abrir>
        </strong>
        <span className="sub-cel">{t(T.roundCurto, { n })}</span>
      </span>
    </span>
  );
}

function Quando({ dia, adversario }: { dia: number | null; adversario: string }) {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  return (
    <span className="c-data">
      <span className="d">{formatarDia(dia)}</span>
      {adversario && <span className="adv">{t(T.contra, { nome: nomeDe(adversario) })}</span>}
    </span>
  );
}

export function CabecalhoDosRounds() {
  const t = useT();
  return (
    <div className="lr cab-lista" aria-hidden="true">
      <span className="c-res">{t(T.resultado)}</span>
      <span className="c-map">{t(T.mapa)}</span>
      <span className="c-round">{t(T.round)}</span>
      <span className="c-data">{t(T.data)}</span>
      <span className="c-lado">{t(T.lado)}</span>
      <span className="c-bomb">{t(T.bomb)}</span>
      <span className="c-strat">{t(T.strat)}</span>
      <span className="c-duelo">{t(T.primeiroDuelo)}</span>
      <span className="c-ver" />
    </div>
  );
}

export function LinhaDeRound({ dados, i, para, aoAbrir }: { dados: Dados; i: number; para: string; aoAbrir: (para: string) => void }) {
  const t = useT();
  const r = dados.rounds[i]!;
  const duelista = r.duelista === null ? '' : (dados.jogadores[r.duelista]?.nome ?? '');
  return (
    <li className="lr">
      <span className="c-res">
        <Res resultado={r.resultado} />
      </span>
      <Mapa r={r} para={para} aoAbrir={aoAbrir} />
      <span className="c-round">{t(T.roundCurto, { n: r.numero ?? '?' })}</span>
      <Quando dia={r.dia} adversario={r.adversario} />
      <span className="c-lado">
        <LadoTag lado={r.lado} />
      </span>
      <span className="c-bomb">{bombCurto(r.bomb) || SEM}</span>
      <span className={classes('c-strat', !r.strat && 'sem')}>{r.strat ? <StratComSeta s={r} ir={aoAbrir} /> : <span className="vazio">{SEM}</span>}</span>
      <span className="c-duelo">
        {r.duelo ? (
          <>
            <span className={classes('duelo-tag', r.duelo === 'OPK' ? 'bom' : 'ruim')}>{t(r.duelo === 'OPK' ? T.opk : T.opd)}</span>
            {r.duelista !== null && duelista && <AvatarDoJogador nome={duelista} indice={r.duelista} tamanho="mini" />}
            <span className="quem">{duelista}</span>
          </>
        ) : (
          <span className="vazio">{SEM}</span>
        )}
      </span>
      <span className="c-ver">
        <Ver url={r.url} rotulo={t(T.assistirDeNovo, { mapa: r.mapa, n: r.numero ?? '?', dia: formatarDia(r.dia) })} />
      </span>
    </li>
  );
}

/** O relógio do round, ou o tempo depois do plant. */
export function useQuando() {
  const t = useT();
  return (relogio: number | null, posPlant: number | null): string =>
    posPlant !== null ? t(T.depoisDoPlant, { s: Math.round(posPlant) }) : relogio !== null ? formatarRelogio(relogio) : SEM;
}
