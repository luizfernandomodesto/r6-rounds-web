import { useId } from 'react';
import { type DesempenhoNoJogo, MAPAS_DA_TENDENCIA, MINIMO_DE_ROUNDS_DO_JOGO } from '../../../../shared/painel/src/analises/index.ts';
import { formatarDia } from '../../../../shared/painel/src/index.ts';
import { curva, type Ponto, xDe } from '../../componentes/curva';
import { Dica, useDica } from '../../componentes/Dica';
import { Dobra } from '../../componentes/Dobra';
import { IconeGrafico } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { classes } from '../../componentes/classes';
import { numero } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useTeamDisplayName } from '../../nucleo/logos';
import { jogadores as T } from '../../textos/jogadores';
import type { ContasDoJogador } from './contas';
import { doJogo, type JogoEscolhido } from './jogo';

interface Escolha {
  escolhido: JogoEscolhido | null;
  /** Sem o mapa de duelos na tela, tocar numa partida só mostra os números dela. */
  aoEscolher: ((jogo: JogoEscolhido) => void) | undefined;
}

/** Quantos mapas aparecem no gráfico. */
const NO_GRAFICO = 12;

/** Rating em cada um dos últimos mapas, com a miniatura do mapa em cada ponto e a média tracejada. */
function GraficoDoRating({ jogos, media, escolhido, aoEscolher }: { jogos: readonly DesempenhoNoJogo[]; media: number } & Escolha) {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  const { lingua } = useLingua();
  const id = `rt${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { dica, abrir, fechar } = useDica();
  const n = jogos.length;
  const max = Math.ceil(Math.max(...jogos.map((j) => j.rating), media) * 2 + 0.2) / 2;
  const marcas = [...Array(max * 2 + 1).keys()].map((v) => v / 2);
  const y = (v: number) => 1000 - (v / max) * 1000;
  const pontos: Ponto[] = jogos.map((j, i) => [xDe(i, n), y(j.rating)]);
  const linha = curva(pontos);
  // datas no eixo: só quando o dia muda, no máximo 4
  const dias = jogos.map((j) => formatarDia(j.dia));
  const comData = dias.map((d, i) => (i === 0 || d !== dias[i - 1] ? i : -1)).filter((i) => i >= 0);
  const passo = Math.max(1, Math.ceil(comData.length / 4));
  const noEixo = comData.filter((_, k) => (comData.length - 1 - k) % passo === 0);
  return (
    <figure className="graf tempo" aria-label={t(T.ratingPorMapa, { n })}>
      <div className="graf-y" aria-hidden="true">
        {marcas.map((v) => (
          <span key={v} style={{ top: `${y(v) / 10}%` }}>
            {numero(v, 1, lingua)}
          </span>
        ))}
      </div>
      <div className="graf-area">
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
          {marcas.map((v) => (
            <line key={v} className="grade" x1="0" x2="1000" y1={y(v)} y2={y(v)} />
          ))}
          <line className="ref" x1="0" x2="1000" y1={y(media)} y2={y(media)} />
          {linha && (
            <g className="serie acao">
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" className="g0" />
                  <stop offset="1" className="g1" />
                </linearGradient>
              </defs>
              <path className="area" d={`${linha}L${pontos[n - 1]![0]},1000L${pontos[0]![0]},1000Z`} fill={`url(#${id})`} />
              <path className="linha" d={linha} />
            </g>
          )}
        </svg>
        {jogos.map((j, i) => {
          const texto = t(T.dicaDoMapa, { mapa: j.mapa, adv: nomeDe(j.adversario), dia: dias[i]!, r: numero(j.rating, 2, lingua), kd: numero(j.kd, 2, lingua), k: j.kills, m: j.mortes });
          return (
            <span
              key={`${j.dia}-${j.adversario}-${j.mapa}-${i}`}
              className={classes('ponto acao com-marca', escolhido && doJogo(j, escolhido) && 'escolhido')}
              style={{ left: `${pontos[i]![0] / 10}%`, top: `${pontos[i]![1] / 10}%` }}
              tabIndex={0}
              role={aoEscolher ? 'button' : 'img'}
              aria-pressed={aoEscolher && Boolean(escolhido) && doJogo(j, escolhido)}
              aria-label={texto}
              onPointerEnter={(e) => abrir(e.currentTarget, texto)}
              onPointerLeave={fechar}
              onFocus={(e) => abrir(e.currentTarget, texto)}
              onBlur={fechar}
              onClick={(e) => {
                abrir(e.currentTarget, texto);
                aoEscolher?.({ dia: j.dia, adversario: j.adversario, mapa: j.mapa });
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                aoEscolher?.({ dia: j.dia, adversario: j.adversario, mapa: j.mapa });
              }}
            >
              <span className="ponto-mapa">
                <Miniatura mapa={j.mapa} />
              </span>
            </span>
          );
        })}
      </div>
      <div className="graf-x" aria-hidden="true">
        {noEixo.map((i) => (
          <span key={i} style={{ left: `${pontos[i]![0] / 10}%` }}>
            {dias[i]}
          </span>
        ))}
      </div>
      <Dica dica={dica} />
    </figure>
  );
}

const Mini = ({ titulo, valor, pe, cor }: { titulo: string; valor: string; pe: string; cor?: 'bom' | 'ruim' | undefined }) => (
  <li>
    <span>{titulo}</span>
    <b className={classes(cor)}>{valor}</b>
    <small>{pe}</small>
  </li>
);

export function Tempo({ contas, escolhido, aoEscolher }: { contas: ContasDoJogador } & Escolha) {
  const t = useT();
  const { lingua } = useLingua();
  const { jogos, ultimos, anteriores, tendencia, melhor, pior } = contas.tempo;
  const media = contas.linha.rating;
  const onde = (j: DesempenhoNoJogo | null) => (j ? `${j.mapa}, ${formatarDia(j.dia)}` : t(T.menosDeRounds, { n: MINIMO_DE_ROUNDS_DO_JOGO }));
  return (
    <Dobra classe="g-tempo" titulo={t(T.noTempo)} icone={<IconeGrafico />} aberto resumo={t(T.emTodosOsMapas)}>
      {jogos.length === 0 ? (
        <p className="sem-grafico">{t(T.semRounds)}</p>
      ) : (
        <>
          <ul className="minis">
            <Mini titulo={t(T.ultimos5)} valor={ultimos.rating === null ? '' : numero(ultimos.rating, 2, lingua)} pe={t(T.rating)} />
            <Mini titulo={t(T.melhor)} valor={melhor ? numero(melhor.rating, 2, lingua) : ''} pe={onde(melhor)} cor="bom" />
            <Mini titulo={t(T.pior)} valor={pior ? numero(pior.rating, 2, lingua) : ''} pe={onde(pior)} cor="ruim" />
            <Mini
              titulo={t(T.tendencia)}
              valor={tendencia === null ? '' : `${tendencia >= 0 ? '+' : '-'}${numero(Math.abs(tendencia) * 100, 0, lingua)}%`}
              pe={tendencia === null || anteriores.mapas < MAPAS_DA_TENDENCIA ? t(T.menosDe10) : t(T.contraOsAnteriores)}
              cor={tendencia === null ? undefined : tendencia >= 0 ? 'bom' : 'ruim'}
            />
          </ul>
          <GraficoDoRating jogos={jogos.slice(-NO_GRAFICO)} media={media} escolhido={escolhido} aoEscolher={aoEscolher} />
          {escolhido && (
            <p className="ver-duelos">
              <button type="button" className="link" onClick={() => document.querySelector('.g-duelo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                {t(T.duelosDe, { jogo: `${escolhido.mapa}, ${formatarDia(escolhido.dia)}` })}
              </button>
            </p>
          )}
          <p className="nota">
            {t(T.ratingPorMapa, { n: Math.min(NO_GRAFICO, jogos.length) })} <span className="ref-leg">{t(T.media, { v: numero(media, 2, lingua) })}</span>
          </p>
        </>
      )}
    </Dobra>
  );
}
