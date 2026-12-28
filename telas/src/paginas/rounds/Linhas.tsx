/** As linhas das listas de rounds e de duelos, como no desenho: no computador uma tabela, no celular um cartão baixo. */
import type { MouseEvent } from 'react';
import { linkSeguro } from '../../../../shared/colunas';
import type { Duelo } from '../../../../shared/painel/src/analises/index.ts';
import { bombCurto, type Dados, formatarDia, formatarRelogio, type Lado, type Resultado, type Round } from '../../../../shared/painel/src/index.ts';
import { AvatarDoJogador } from '../../componentes/Avatar';
import { classes } from '../../componentes/classes';
import { IconePlay } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { useT } from '../../nucleo/lingua';
import { cliqueDeDentro } from '../../nucleo/rota';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { rounds as T } from '../../textos/rounds';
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

/** O botão do vídeo (nova aba). Sem link que abra, não aparece. */
export function Ver({ url, rotulo }: { url: string; rotulo: string }) {
  const t = useT();
  const seguro = linkSeguro(url);
  if (!seguro) return null;
  return (
    <a className="ver" href={seguro} target="_blank" rel="noopener noreferrer" aria-label={rotulo}>
      <IconePlay />
      <span>{t(T.assistir)}</span>
    </a>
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

function Mapa({ r, para, aoAbrir }: { r: Round | Duelo; para: string; aoAbrir: (para: string) => void }) {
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
  return (
    <span className="c-data">
      <span className="d">{formatarDia(dia)}</span>
      {adversario && <span className="adv">{t(T.contra, { nome: adversario })}</span>}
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

export function CabecalhoDosDuelos() {
  const t = useT();
  return (
    <div className="ld cab-lista" aria-hidden="true">
      <span className="c-tipo">{t(T.evento)}</span>
      <span className="c-jog">{t(T.jogador)}</span>
      <span className="c-map">{t(T.mapa)}</span>
      <span className="c-data">{t(T.data)}</span>
      <span className="c-lado">{t(T.lado)}</span>
      <span className="c-hora">{t(T.relogio)}</span>
      <span className="c-sit">{t(T.situacao)}</span>
      <span className="c-duelo" />
      <span className="c-res">{t(T.round)}</span>
      <span className="c-ver" />
    </div>
  );
}

/** O relógio do round, ou o tempo depois do plant. */
export function useQuando() {
  const t = useT();
  return (relogio: number | null, posPlant: number | null): string =>
    posPlant !== null ? t(T.depoisDoPlant, { s: Math.round(posPlant) }) : relogio !== null ? formatarRelogio(relogio) : SEM;
}

export function LinhaDeDuelo({ dados, d, para, aoAbrir }: { dados: Dados; d: Duelo; para: string; aoAbrir: (para: string) => void }) {
  const t = useT();
  const quando = useQuando();
  const kill = d.tipo === 'kill';
  const jogador = d.jogador === null ? d.quem : (dados.jogadores[d.jogador]?.nome ?? d.quem);
  const dif = d.nos === null || d.eles === null ? null : d.nos - d.eles;
  return (
    <li className="ld">
      <span className="c-tipo">
        <span className={classes('evento', kill ? 'bom' : 'ruim')}>{t(kill ? T.kill : T.morte)}</span>
      </span>
      <span className="c-jog">
        {d.jogador !== null && <AvatarDoJogador nome={jogador} indice={d.jogador} tamanho="mini" />}
        <span className="nome-jog">
          {jogador || SEM}
          {d.oponente && <small>{t(kill ? T.matou : T.morreuPara, { x: d.oponente })}</small>}
        </span>
      </span>
      <Mapa r={d} para={para} aoAbrir={aoAbrir} />
      <Quando dia={d.dia} adversario={d.adversario} />
      <span className="c-lado">
        <LadoTag lado={d.lado} />
      </span>
      <span className="c-hora">{quando(d.relogio, d.posPlant)}</span>
      <span className={classes('c-sit', dif !== null && (dif > 0 ? 'bom' : dif < 0 ? 'ruim' : 'igual'))}>{dif === null ? SEM : `${d.nos}v${d.eles}`}</span>
      <span className="c-duelo">
        {d.abertura && <span className={classes('duelo-tag', d.abertura === 'OPK' ? 'bom' : 'ruim')}>{t(T.primeiro)}</span>}
        {d.trocada && <span className="duelo-tag trocada">{t(T.trocada)}</span>}
      </span>
      <span className="c-res">
        <span className="rn">{t(T.roundCurto, { n: d.numero ?? '?' })}</span>
        <Res resultado={d.resultado} />
      </span>
      <span className="c-ver">
        <Ver url={d.url} rotulo={t(T.assistirEm, { quem: jogador || SEM, quando: `${d.mapa} ${t(T.roundCurto, { n: d.numero ?? '?' })} ${quando(d.relogio, d.posPlant)}` })} />
      </span>
    </li>
  );
}
