/** Quem ganha mais: os times do melhor para o pior no mapa, no bomb e nos eventos escolhidos. */
import { type MouseEvent, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Stats } from '../../../../shared/stats.ts';
import { Anel } from '../../componentes/Anel';
import { BarraDividida, Trilho } from '../../componentes/Barras';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { Grade, type Molde } from '../../componentes/Grade';
import { Miniatura } from '../../componentes/Miniatura';
import { escreverOrdem, lerOrdem } from '../../componentes/ordem';
import { TitulosComSeta, type TituloComSeta } from '../../componentes/TitulosComSeta';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link } from '../../nucleo/rota';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { mapas as M } from '../../textos/mapas';
import { statsPage as T } from '../../textos/statsPage';
import type { Texto } from '../../textos/tipos';
import { vods as V } from '../../textos/vods';
import { Grande } from '../inicio/Grande';
import { Capa } from './Capa';
import { bombsDoCenario, bombsDoMapa, cobertura, type ColunaDoRanking, COLUNAS_DO_RANKING, disputar, melhorTime, type Metrica, metricaDa, METRICAS, minimoDeRounds, rankingDeTimes, type TimeNaDisputa, type TimeNoRanking } from './contas';
import { LogoDaFonte } from './Imagens';
import { nomeDoBomb, nomeDoMapa } from './nomes';
import { OQueCobre } from './OQueCobre';
import { type Escolhas, metricaDoLado } from './useEscolhas';

const MOLDE: Molde = { larga: 'hhhhrrrrrrrr/mmmmmmmbbbbb', media: 'hhhhhrrrrrrr/mmmmmmmmmmmm/bbbbbbbbbbbb' };
/** Quantos times aparecem antes do "todos". */
const ANTES = 10;
/** Quantos bombs, com todos os mapas na tela. */
const BOMBS_ANTES = 6;

const MELHOR: Readonly<Record<Metrica, Texto>> = { geral: T.melhorNoGeral, atk: T.melhorNoAtaque, def: T.melhorNaDefesa };
const DE_WINRATE = { ascending: M.menorPrimeiro, descending: M.maiorPrimeiro } as const;
const TITULOS: Record<ColunaDoRanking, TituloComSeta> = {
  time: { nome: T.time, sentidos: { ascending: V.aZ, descending: V.zA }, texto: true },
  mapas: { nome: T.mapas, sentidos: { ascending: T.menosMapas, descending: T.maisMapas } },
  rounds: { nome: T.rounds, sentidos: { ascending: M.menosRounds, descending: M.maisRounds } },
  atk: { nome: I.ataque, curto: I.atq, sentidos: DE_WINRATE },
  def: { nome: I.defesa, curto: I.def, sentidos: DE_WINRATE },
  geral: { nome: I.geral, sentidos: DE_WINRATE },
};

export function Ranking({ stats, escolhas }: { stats: Stats; escolhas: Escolhas }) {
  const { ve } = useVisao();
  const { recorte } = escolhas;
  const pelosBombs = !ve('stats.times');
  const lista = useMemo(() => rankingDeTimes(stats, recorte, pelosBombs), [stats, recorte, pelosBombs]);
  return (
    <Grade
      className="g-mapa"
      molde={MOLDE}
      quadros={[
        ['h', ['stats.times', 'stats.bombsites'], <div className="a-mhero"><Heroi lista={lista} escolhas={escolhas} /></div>],
        ['r', ['stats.times', 'stats.bombsites'], <Lista lista={lista} escolhas={escolhas} />],
        ['m', recorte.mapa ? 'stats.bombsites' : ['stats.times', 'stats.bombsites'], recorte.mapa ? <EmCadaBomb stats={stats} escolhas={escolhas} /> : <EmCadaMapa stats={stats} escolhas={escolhas} pelosBombs={pelosBombs} />],
        ['b', 'stats.bombsites', <AtaqueContraDefesa key={recorte.mapa} stats={stats} escolhas={escolhas} />],
      ]}
    />
  );
}

/** A tela de um time, com os mesmos mapas e eventos. Quem não vê os números dos times fica sem o link. */
function useLinkDoTime(escolhas: Escolhas): (nome: string) => string | null {
  const { ve } = useVisao();
  return (nome) => (ve('stats.times') ? escolhas.para({ aba: 'times', time: nome, bomb: '', lado: '', ordem: '' }) : null);
}
const OuLink = ({ para, classe, titulo, children }: { para: string | null; classe: string; titulo?: string; children: React.ReactNode }) =>
  para ? (
    <Link className={classe} para={para} title={titulo}>
      {children}
    </Link>
  ) : (
    <span className={classe}>{children}</span>
  );

// ---------------------------------------------------------------- a resposta

/** O bloco da resposta: onde (o mapa ou o bomb), o melhor time e, embaixo, o melhor em cada lado. */
function Heroi({ lista, escolhas }: { lista: readonly TimeNoRanking[]; escolhas: Escolhas }) {
  const t = useT();
  const { lingua } = useLingua();
  const linkDo = useLinkDoTime(escolhas);
  const { recorte, lado } = escolhas;
  const metrica = metricaDoLado(lado);
  const noBomb = recorte.bomb !== '';
  const lider = melhorTime(lista, metrica, noBomb);
  const outras = METRICAS.filter((m) => m !== metrica).map((m) => ({ m, time: melhorTime(lista, m, noBomb) }));
  const bomb = noBomb ? nomeDoBomb(recorte.bomb) : null;
  const mapa = recorte.mapa ? nomeDoMapa(recorte.mapa) : '';
  const taxa = lider?.[metrica];
  return (
    <section className="principal g-mhero" aria-label={t(T.melhorTime)}>
      <Capa mapa={recorte.mapa} titulo={bomb?.nome ?? (mapa || t(T.todosOsMapas))} sub={bomb ? [mapa, bomb.andar].filter(Boolean).join(', ') : ''} />
      {lider && taxa ? (
        <>
          <div className="m-geral">
            <div>
              <Anel
                raio={86}
                espessura={16}
                partes={[{ cor: 'w', v: taxa.w }, { cor: 'l', v: taxa.n - taxa.w }]}
                rotulo={`${lider.nome}, ${t(T.winrate)}: ${porCento(taxa.valor, 0, lingua)}, ${t(T.nRounds, { n: taxa.n })}`}
              >
                <span>{t(T.winrate)}</span>
                <b>
                  <Grande valor={taxa.valor} />
                </b>
                <span>{t(T.nRounds, { n: taxa.n })}</span>
              </Anel>
              <OuLink para={linkDo(lider.nome)} classe="st-lider" titulo={t(T.verTime)}>
                <span className="st-lider-rot">{t(metrica === 'geral' ? T.melhorTime : MELHOR[metrica])}</span>
                <LogoDaFonte src={lider.logo} nome={lider.nome} tamanho="grande" />
                <strong>{lider.nome}</strong>
                {lider.ganhos + lider.perdidos > 0 && <small>{t(T.vd, { w: lider.ganhos, l: lider.perdidos })}</small>}
              </OuLink>
            </div>
          </div>
          <div className="m-ult">
            <ol>
              {outras.map(({ m, time }) => time && (
                <li key={m}>
                  <OuLink para={linkDo(time.nome)} classe="st-outro" titulo={t(T.verTime)}>
                    <LogoDaFonte src={time.logo} nome={time.nome} />
                    <span className="m-adv">
                      <small>{t(MELHOR[m])}</small>
                      <span>{time.nome}</span>
                    </span>
                    <b>{porCento(time[m].valor, 0, lingua)}</b>
                  </OuLink>
                </li>
              ))}
            </ol>
          </div>
        </>
      ) : (
        <p className="st-ninguem">{t(T.ninguem, { n: minimoDeRounds(lista, metrica, noBomb) })}</p>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- a lista

function Winrate({ time, metrica, forte, poucos }: { time: TimeNaDisputa; metrica: Metrica; forte: boolean; poucos: boolean }) {
  const t = useT();
  const { lingua } = useLingua();
  const { valor, n, w } = time[metrica];
  const cor = metrica === 'geral' ? (poucos ? undefined : valor >= 0.5 ? 'bom' : 'ruim') : metrica;
  return (
    <span className={classes('st-win', metrica, forte && 'forte', poucos && 'fraco')} title={n > 0 ? t(I.deRounds, { w, n }) : undefined}>
      <span className="so-leitor">{t(TITULOS[metrica].nome)} </span>
      <b>{n > 0 ? porCento(valor, 0, lingua) : '-'}</b>
      {n > 0 ? <Trilho valor={valor} cor={cor} /> : <span className="trilho" />}
    </span>
  );
}

function Lista({ lista, escolhas }: { lista: readonly TimeNoRanking[]; escolhas: Escolhas }) {
  const t = useT();
  const linkDo = useLinkDoTime(escolhas);
  const [tudo, setTudo] = useState(false);
  const { recorte, lado, ordem: pedida, mudar } = escolhas;
  const doLado = metricaDoLado(lado);
  const noBomb = recorte.bomb !== '';
  // por bomb a fonte não diz quem ganhou o mapa
  const comMapas = lista.some((x) => x.ganhos + x.perdidos > 0);
  const setas = COLUNAS_DO_RANKING.filter((c) => c !== 'mapas' || comMapas);
  const padrao = { id: doLado, sentido: 'descending' } as const;
  const ordem = lerOrdem(pedida, setas, padrao);
  const metrica = metricaDa(ordem.id, doLado);
  const minimo = minimoDeRounds(lista, metrica, noBomb);
  const times = disputar(lista, metrica, minimo, ordem, doLado);
  // o botão fica no fim da lista: ao fechar, a tela vai com ele
  const abreOuFecha = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    flushSync(() => setTudo(!tudo));
    if (tudo) currentTarget.scrollIntoView({ block: 'center' });
  };
  return (
    <section className="cartao g-rank">
      <div className="cab">
        <h2>{t(T.timesPorWinrate)}</h2>
      </div>
      {times.length === 0 ? (
        <p className="sem-grafico">{t(T.nenhumNoFiltro)}</p>
      ) : (
        <div className={classes('st-lista', comMapas && 'com-mapas')}>
          <TitulosComSeta classe="st-titulos" setas={setas} titulos={TITULOS} ordem={ordem} aoOrdenar={(o) => mudar({ ordem: escreverOrdem(o) === escreverOrdem(padrao) ? '' : escreverOrdem(o) })} />
          <ol>
            {times.slice(0, tudo ? undefined : ANTES).map((time) => (
              <li key={time.nome} className={classes(time.lugar === null && 'st-fora')}>
                <OuLink para={linkDo(time.nome)} classe="st-linha">
                  <span className={classes('st-lugar', time.lugar !== null && time.lugar <= 3 && `p${time.lugar}`)}>
                    {time.lugar !== null && <span className="so-leitor">{t(T.lugar)} </span>}
                    {time.lugar ?? '-'}
                  </span>
                  <LogoDaFonte src={time.logo} nome={time.nome} />
                  <span className="st-nome">
                    <strong>{time.nome}</strong>
                    {time.lugar === null ? <small>{metrica === 'geral' ? t(T.abaixoDoMinimo, { n: minimo }) : t(I.poucosNoLado, { n: minimo, lado: t(metrica === 'atk' ? I.atq : I.def) })}</small> : comMapas && <small className="st-vd">{t(T.vd, { w: time.ganhos, l: time.perdidos })}</small>}
                  </span>
                  {comMapas && (
                    <span className="st-mapas">
                      <span>{t(T.vd, { w: time.ganhos, l: time.perdidos })}</span>
                      <BarraDividida classe="wdl-barra" partes={[{ cor: 'w', nome: t(I.vitoria), v: time.ganhos }, { cor: 'l', nome: t(I.derrota), v: time.perdidos }]} />
                    </span>
                  )}
                  <span className="st-rounds">{time[doLado].n}</span>
                  {(['atk', 'def', 'geral'] as const).map((m) => (
                    <Winrate key={m} time={time} metrica={m} forte={m === metrica} poucos={time.lugar === null} />
                  ))}
                </OuLink>
              </li>
            ))}
          </ol>
        </div>
      )}
      {times.length > ANTES && (
        <div className="rk-pe">
          <Botao aria-expanded={tudo} onClick={abreOuFecha}>
            {tudo ? t(T.menosTimes) : t(T.osNTimes, { n: times.length })}
          </Botao>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- o melhor em cada lugar

/** Um quadro por mapa, com o melhor time dele: tocar escolhe o mapa. */
function EmCadaMapa({ stats, escolhas, pelosBombs }: { stats: Stats; escolhas: Escolhas; pelosBombs: boolean }) {
  const t = useT();
  const { lingua } = useLingua();
  const { recorte, lado, para } = escolhas;
  const metrica = metricaDoLado(lado);
  const mapas = useMemo(
    () =>
      stats.meta.mapas
        .map((mapa) => {
          const lista = rankingDeTimes(stats, { ...recorte, mapa, bomb: '' }, pelosBombs);
          return { mapa, nome: nomeDoMapa(mapa), jogado: lista.length > 0, melhor: melhorTime(lista, metrica, false), minimo: minimoDeRounds(lista, metrica, false) };
        })
        .sort((a, b) => a.nome.localeCompare(b.nome)),
    [stats, recorte, metrica, pelosBombs],
  );
  return (
    <section className="cartao st-em-cada">
      <div className="cab">
        <h2>{t(T.melhorEmCadaMapa)}</h2>
        {lado && <span className={`lado-tag ${lado}`}>{t(lado === 'atk' ? I.ataque : I.defesa)}</span>}
      </div>
      <ul className="st-quadros">
        {mapas.map(({ mapa, nome, jogado, melhor, minimo }) => (
          <li key={mapa}>
            <Link className="st-quadro" para={para({ mapa })}>
              <span className="capa">
                <Miniatura mapa={nome} tamanho="grande" />
                <b>{nome}</b>
              </span>
              {melhor ? (
                <span className="st-quem">
                  <LogoDaFonte src={melhor.logo} nome={melhor.nome} />
                  <span>
                    <strong>{melhor.nome}</strong>
                    <small>{t(I.deRounds, { w: melhor[metrica].w, n: melhor[metrica].n })}</small>
                  </span>
                  <b className="st-pct">{porCento(melhor[metrica].valor, 0, lingua)}</b>
                </span>
              ) : (
                <span className="st-quem st-nada">{jogado ? t(T.ninguem, { n: minimo }) : t(T.nenhumNoFiltro)}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Os bombs do mapa, cada um com o melhor no ataque e o melhor na defesa: tocar no nome escolhe o bomb; no time, abre o time. */
function EmCadaBomb({ stats, escolhas }: { stats: Stats; escolhas: Escolhas }) {
  const t = useT();
  const { lingua } = useLingua();
  const linkDo = useLinkDoTime(escolhas);
  const { recorte, lado, para } = escolhas;
  const bombs = useMemo(
    () =>
      bombsDoMapa(stats, recorte.mapa).map((bomb) => {
        const lista = rankingDeTimes(stats, { ...recorte, bomb });
        return { bomb, melhores: (['atk', 'def'] as const).map((m) => ({ m, time: melhorTime(lista, m, true), minimo: minimoDeRounds(lista, m, true) })) };
      }),
    [stats, recorte],
  );
  return (
    <section className="cartao st-em-cada">
      <div className="cab">
        <h2>{t(T.melhorEmCadaBomb)}</h2>
      </div>
      <ul className="st-bombs">
        {bombs.map(({ bomb, melhores }) => {
          const { nome, andar } = nomeDoBomb(bomb);
          const aberto = bomb === recorte.bomb;
          return (
            <li key={bomb} className={classes(recorte.bomb !== '' && !aberto && 'apagado', aberto && 'aberto')}>
              <h3>
                <Link className="link-linha" parada para={para({ bomb: aberto ? '' : bomb })} aria-current={aberto || undefined}>
                  {nome}
                </Link>
                {andar && <small>{andar}</small>}
              </h3>
              {melhores.filter((x) => !lado || x.m === lado).map(({ m, time, minimo }) => (
                <div key={m} className="st-no-lado">
                  <span className={`lado-tag ${m}`}>{t(m === 'atk' ? I.ataque : I.defesa)}</span>
                  {time ? (
                    <OuLink para={linkDo(time.nome)} classe="st-quem" titulo={t(T.verTime)}>
                      <LogoDaFonte src={time.logo} nome={time.nome} />
                      <span>
                        <strong>{time.nome}</strong>
                        <small>{t(I.deRounds, { w: time[m].w, n: time[m].n })}</small>
                      </span>
                      <b className="st-pct">{porCento(time[m].valor, 0, lingua)}</b>
                    </OuLink>
                  ) : (
                    <span className="st-quem st-nada">{t(T.ninguem, { n: minimo })}</span>
                  )}
                </div>
              ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- o cenário

type SetaDosBombs = 'bomb' | 'rounds' | 'atk' | 'def';
const TITULOS_DOS_BOMBS: Record<SetaDosBombs, TituloComSeta> = { bomb: { ...TITULOS.time, nome: T.bombsite }, rounds: TITULOS.rounds, atk: TITULOS.atk, def: TITULOS.def };
const SETAS_DOS_BOMBS = Object.keys(TITULOS_DOS_BOMBS) as SetaDosBombs[];

function AtaqueContraDefesa({ stats, escolhas }: { stats: Stats; escolhas: Escolhas }) {
  const t = useT();
  const { lingua } = useLingua();
  const { recorte } = escolhas;
  const [tudo, setTudo] = useState(false);
  const [ordem, setOrdem] = useState<{ id: string; sentido: 'ascending' | 'descending' }>({ id: 'rounds', sentido: 'descending' });
  const bombs = useMemo(() => bombsDoCenario(stats, recorte).map((b) => ({ ...b, ...nomeDoBomb(b.bomb), doMapa: nomeDoMapa(b.mapa) })), [stats, recorte]);
  const cobre = useMemo(() => cobertura(stats, 'bombs', recorte), [stats, recorte]);
  const sinal = ordem.sentido === 'ascending' ? 1 : -1;
  const ordenados = [...bombs].sort((a, b) => sinal * (ordem.id === 'bomb' ? a.nome.localeCompare(b.nome) : ordem.id === 'rounds' ? a.rounds - b.rounds : ordem.id === 'atk' ? a.atk.valor - b.atk.valor : a.def.valor - b.def.valor) || b.rounds - a.rounds);
  const um = recorte.mapa !== '';
  const abreOuFecha = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    flushSync(() => setTudo(!tudo));
    if (tudo) currentTarget.scrollIntoView({ block: 'center' });
  };
  return (
    <section className="cartao g-bombs st-contra">
      <div className="cab">
        <h2>{t(T.ataqueContraDefesa)}</h2>
      </div>
      <p className="nota sub">{t(T.ataqueContraDefesaNota)}</p>
      <OQueCobre cobre={cobre} />
      {ordenados.length === 0 ? (
        <p className="sem-grafico">{t(T.nenhumNoFiltro)}</p>
      ) : (
        <div className="st-contra-lista">
          <TitulosComSeta classe="st-contra-titulos" setas={SETAS_DOS_BOMBS} titulos={TITULOS_DOS_BOMBS} ordem={ordem} aoOrdenar={setOrdem} />
          <ul>
            {ordenados.slice(0, um || tudo ? undefined : BOMBS_ANTES).map((b) => (
              <li key={`${b.mapa}|${b.bomb}`}>
                {!um && <Miniatura mapa={b.doMapa} />}
                <span className="st-nome">
                  <strong>{b.nome}</strong>
                  <small>{um ? b.andar : b.doMapa}</small>
                </span>
                <span className="st-rounds">{b.rounds}</span>
                <b className="atk">{porCento(b.atk.valor, 0, lingua)}</b>
                <b className="def">{porCento(1 - Math.round(b.atk.valor * 100) / 100, 0, lingua)}</b>
                <BarraDividida classe="wdl-barra st-duas" partes={[{ cor: 'atk', nome: t(I.ataque), v: b.atk.w }, { cor: 'def', nome: t(I.defesa), v: b.def.w }]} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {!um && ordenados.length > BOMBS_ANTES && (
        <div className="rk-pe">
          <Botao aria-expanded={tudo} onClick={abreOuFecha}>
            {tudo ? t(M.menosBombs) : t(M.osNBombs, { n: ordenados.length })}
          </Botao>
        </div>
      )}
    </section>
  );
}
