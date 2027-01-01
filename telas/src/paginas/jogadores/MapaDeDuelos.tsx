import { type MouseEvent, useState } from 'react';
import { type Duelo, JANELA_DE_TROCA, pontoNoMapa } from '../../../../shared/painel/src/analises/index.ts';
import { bombCurto, formatarDia, formatarRelogio } from '../../../../shared/painel/src/index.ts';
import { linkSeguro } from '../../../../shared/colunas.ts';
import { Dobra } from '../../componentes/Dobra';
import { IconeAnterior, IconePlay, IconeProximo, IconeRaio } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { classes } from '../../componentes/classes';
import { useT } from '../../nucleo/lingua';
import { useTeamDisplayName } from '../../nucleo/logos';
import { jogadores as T } from '../../textos/jogadores';
import { inicio as I } from '../../textos/inicio';
import { LinkDoVideo } from '../../video/LinkDoVideo';
import type { ContasDoJogador } from './contas';
import { doJogo, type JogoEscolhido } from './jogo';

const TIPOS = ['todos', 'kill', 'morte', 'abertura', 'plant', 'trocada', 'troca', 'atras'] as const;
type Tipo = (typeof TIPOS)[number];
const NOMES: Record<Tipo, keyof typeof T> = { todos: 'todos', kill: 'soKills', morte: 'soMortes', abertura: 'soAberturas', plant: 'soDepoisDoPlant', trocada: 'soTrocadas', troca: 'soTrocas', atras: 'desvantagem' };

const doTipo = (d: Duelo, tipo: Tipo): boolean => {
  if (tipo === 'todos') return true;
  if (tipo === 'abertura') return d.abertura !== null;
  if (tipo === 'plant') return d.posPlant !== null;
  if (tipo === 'trocada') return d.trocada === true;
  if (tipo === 'troca') return d.troca;
  if (tipo === 'atras') return d.nos !== null && d.eles !== null && d.nos < d.eles;
  return d.tipo === tipo;
};

interface Ponto {
  d: Duelo;
  /** Posição no desenho, em porcentagem. */
  x: number;
  y: number;
}

/**
 * Onde cada duelo cai: na horizontal o relógio do round (3:00 à esquerda, 0:00 perto da direita, depois do plant no
 * canto), na vertical a diferença de jogadores vivos. Um empurrãozinho fixo separa os que caem no mesmo lugar.
 */
function posicionar(duelos: readonly Duelo[]): Ponto[] {
  const comLugar: Ponto[] = [];
  for (const d of duelos) {
    const p = pontoNoMapa(d);
    if (!p) continue;
    const n = comLugar.length;
    const x = p.depoisDoPlant ? 84 + (Math.min(d.posPlant ?? 0, 45) / 45) * 14 : (p.x / 180) * 80;
    const dif = Math.max(-4, Math.min(4, p.y));
    const jx = (((n * 7919) % 100) / 100 - 0.5) * 1.6;
    const jy = (((n * 104729) % 100) / 100 - 0.5) * 9.4;
    comLugar.push({ d, x: Math.max(1.2, Math.min(98.8, x + jx + 1)), y: 50 - dif * 11 + jy });
  }
  return comLugar;
}

/** Cada kill e cada morte dele num plano; tocar num ponto mostra o round e o vídeo. */
export function MapaDeDuelos({ contas, jogo, aoLimparJogo }: { contas: ContasDoJogador; jogo: JogoEscolhido | null; aoLimparJogo: () => void }) {
  const t = useT();
  const [tipo, setTipo] = useState<Tipo>('todos');
  const [escolhido, setEscolhido] = useState(0);
  const duelos = jogo ? contas.duelos.filter((d) => doJogo(d, jogo)) : contas.duelos;
  const todos = posicionar(duelos);
  const visiveis = todos.filter((p) => doTipo(p.d, tipo));
  const n = visiveis.length;
  const atual = n ? Math.min(escolhido, n - 1) : 0;
  const sel = visiveis[atual];
  const ir = (i: number) => setEscolhido((i + n) % n);

  // no celular os pontos são pequenos: tocar perto escolhe o mais próximo
  const tocar = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    let melhor = -1;
    let distancia = Infinity;
    visiveis.forEach((p, i) => {
      const dist = Math.hypot((p.x / 100) * r.width - (e.clientX - r.left), (p.y / 100) * r.height - (e.clientY - r.top));
      if (dist < distancia) {
        distancia = dist;
        melhor = i;
      }
    });
    if (melhor >= 0 && distancia <= 36) setEscolhido(melhor);
  };

  return (
    <Dobra classe="g-duelo" titulo={t(T.mapaDeDuelos)} icone={<IconeRaio />} resumo={t(T.nDuelos, { n: duelos.length })} abrirCom={jogo}>
      {jogo && (
        <p className="chips dm-jogo">
          <button type="button" aria-pressed="true" aria-label={t(T.tirarPartida, { jogo: `${jogo.mapa}, ${formatarDia(jogo.dia)}` })} onClick={aoLimparJogo}>
            {jogo.mapa}, {formatarDia(jogo.dia)} {'\u00d7'}
          </button>
        </p>
      )}
      {todos.length === 0 ? (
        <p className="sem-grafico">{t(T.semRelogio)}</p>
      ) : (
        <>
          <p className="nota sub">{tipo === 'trocada' || tipo === 'troca' ? t(T.regraDaTroca, { s: JANELA_DE_TROCA }) : t(T.cadaDuelo)}</p>
          <div className="chips" role="group" aria-label={t(T.tipoDeDuelo)}>
            {TIPOS.map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={x === tipo}
                onClick={() => {
                  setTipo(x);
                  setEscolhido(0);
                }}
              >
                {t(T[NOMES[x]])}
              </button>
            ))}
          </div>
          <div className="dm">
            <div className="dm-plano">
              <div className="dm-y" aria-hidden="true">
                <span style={{ top: '6%' }}>+4</span>
                <span style={{ top: '28%' }}>+2</span>
                <span style={{ top: '50%' }}>0</span>
                <span style={{ top: '72%' }}>{'\u22122'}</span>
                <span style={{ top: '94%' }}>{'\u22124'}</span>
              </div>
              {/* o teclado anda pelos duelos com as setas ao lado; o clique na área é um atalho para o dedo e o mouse */}
              <div className="dm-area" onClick={tocar} role="presentation">
                <span className="dm-rot cima">{t(T.vantagem)}</span>
                <span className="dm-rot baixo">{t(T.desvantagem)}</span>
                <span className="dm-zero" />
                <span className="dm-plant" />
                {todos.map((p) => (
                  <span
                    key={p.d.evento}
                    className={classes('dp', p.d.tipo === 'morte' && 'm', p.d.abertura !== null && 'pri', !doTipo(p.d, tipo) && 'fora', p.d === sel?.d && 'sel')}
                    style={{ left: `${p.x.toFixed(2)}%`, top: `${p.y.toFixed(2)}%` }}
                  />
                ))}
              </div>
              <div className="dm-x" aria-hidden="true">
                <span style={{ left: '1%' }}>3:00</span>
                <span style={{ left: '27.7%' }}>2:00</span>
                <span style={{ left: '54.3%' }}>1:00</span>
                <span style={{ left: '81%' }}>0:00</span>
                <span className="pp" style={{ left: '92%' }}>
                  <span className="so-pc">{t(T.depoisDoPlant)}</span>
                  <span className="so-cel">{t(T.plant)}</span>
                </span>
              </div>
            </div>
            <aside className="dm-sel" aria-live="polite">
              {sel ? (
                <Detalhe duelo={sel.d} posicao={atual + 1} total={n} anterior={() => ir(atual - 1)} proximo={() => ir(atual + 1)} />
              ) : (
                <p className="sem-grafico">{t(T.semDuelos)}</p>
              )}
            </aside>
          </div>
          <p className="legenda dm-leg">
            <span className="k">{t(T.kill)}</span>
            <span className="m">{t(T.morte)}</span>
            <span className="pri">{t(T.aberturas)}</span>
          </p>
        </>
      )}
    </Dobra>
  );
}

function Detalhe({ duelo: d, posicao, total, anterior, proximo }: { duelo: Duelo; posicao: number; total: number; anterior: () => void; proximo: () => void }) {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  const kill = d.tipo === 'kill';
  const video = linkSeguro(d.url);
  const dif = (d.nos ?? 0) - (d.eles ?? 0);
  const linhas: [string, string][] = [
    [t(T.relogio), d.posPlant !== null ? t(T.plantMais, { s: Math.round(d.posPlant) }) : formatarRelogio(d.relogio)],
    [t(T.situacao), `${d.nos}v${d.eles}, ${t(dif > 0 ? T.vantagem : dif < 0 ? T.desvantagem : T.igualdade)}`],
    [t(T.ladoEBomb), [d.lado && t(d.lado === 'atk' ? I.ataque : I.defesa), bombCurto(d.bomb)].filter(Boolean).join(', ')],
  ];
  if (d.resultado) linhas.push([t(T.resultado), t(d.resultado === 'W' ? T.roundGanho : T.roundPerdido)]);
  if (d.oponente) linhas.push([t(kill ? T.matou : T.morreuPara), d.oponente]);
  return (
    <>
      <div className="dm-nav">
        <button type="button" aria-label={t(T.anterior)} onClick={anterior}>
          <IconeAnterior />
        </button>
        <span>
          <strong className={kill ? 'bom' : 'ruim'}>{t(kill ? T.kill : T.morte)}</strong>
          <small>{t(T.umDe, { a: posicao, b: total })}</small>
        </span>
        <button type="button" aria-label={t(T.proximo)} onClick={proximo}>
          <IconeProximo />
        </button>
      </div>
      <div className="dm-capa">
        <Miniatura mapa={d.mapa} tamanho="grande" />
        <span className="dm-titulo">
          <strong>{d.numero === null ? d.mapa : t(T.roundN, { mapa: d.mapa, n: d.numero })}</strong>
          <small>{t(T.contra, { adv: nomeDe(d.adversario), dia: formatarDia(d.dia) })}</small>
        </span>
      </div>
      <dl>
        {linhas.map(([titulo, valor]) => (
          <div key={titulo}>
            <dt>{titulo}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      {video && (
        <LinkDoVideo className="botao primario" url={video}>
          <IconePlay />
          {t(T.verRound)}
        </LinkDoVideo>
      )}
    </>
  );
}
