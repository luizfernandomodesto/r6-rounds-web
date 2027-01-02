/** Um time por inteiro, no desenho da tela Maps: a resposta e os eventos dele, os mapas, os bombs, os bans, os jogadores e os operadores. */
import { useMemo } from 'react';
import type { Stats } from '../../../../shared/stats.ts';
import { Anel } from '../../componentes/Anel';
import { BarraDividida, Trilho } from '../../componentes/Barras';
import { Botao } from '../../componentes/Botao';
import { CartaoNumero } from '../../componentes/CartaoNumero';
import { classes } from '../../componentes/classes';
import { Dobra } from '../../componentes/Dobra';
import { Vazio } from '../../componentes/Estados';
import { Grade, type Molde } from '../../componentes/Grade';
import { Grafico, type Serie } from '../../componentes/Grafico';
import { IconeAtaque, IconeCadeado, IconeChevron, IconeDefesa, IconeJogadores, IconeMapas } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { ordenarLinhas, lerOrdem, escreverOrdem } from '../../componentes/ordem';
import { Par } from '../../componentes/Par';
import { TitulosComSeta, type TituloComSeta } from '../../componentes/TitulosComSeta';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link } from '../../nucleo/rota';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { mapas as M } from '../../textos/mapas';
import { statsPage as T } from '../../textos/statsPage';
import { vods as V } from '../../textos/vods';
import type { Taxa } from '../inicio/contas';
import { Grande } from '../inicio/Grande';
import { Capa } from './Capa';
import { ComTodos } from './ComTodos';
import { type BombDaEquipe, bombsDaEquipe, type Cobertura, cobertura, disputar, type EventoDaEquipe, eventosDaEquipe, ligaDaEquipe, type LinhaDeJogador, linhasDosJogadores, linhasDosOperadores, type MapaDaEquipe, mapasDaEquipe, minimoDeRounds, minimoEntre, type NumerosDaEquipe, numerosDaEquipe, PISO, rankingDeTimes } from './contas';
import { LogoDaFonte, OperadorDaFonte } from './Imagens';
import { TabelaDeJogadores } from './Jogadores';
import { nomeDoBomb, nomeDoMapa } from './nomes';
import { OQueCobre } from './OQueCobre';
import { ListasDeOperadores } from './Operadores';
import { SEM_FILTROS, type Escolhas } from './useEscolhas';

const MOLDE: Molde = {
  larga: 'hhhhkkkkkkkk/hhhhrrrrrrrr/bbbbbbbbbbbb/ggggggggnnnn/jjjjjjjjjjjj/oooooooooooo',
  media: 'hhhhhkkkkkkk/hhhhhrrrrrrr/bbbbbbbbbbbb/gggggggggggg/nnnnnnnnnnnn/jjjjjjjjjjjj/oooooooooooo',
};
/** Quantos eventos aparecem no bloco da resposta. */
const ULTIMOS = 5;
/** Quantos operadores banidos de cada lado. */
const BANIDOS = 5;

export function Equipe({ stats, escolhas }: { stats: Stats; escolhas: Escolhas }) {
  const t = useT();
  const { time, recorte, contam, eventos: todos, mudar } = escolhas;
  const contas = useMemo(
    () => ({
      numeros: numerosDaEquipe(stats, time, recorte),
      mapas: mapasDaEquipe(stats, time, recorte.eventos),
      eventos: eventosDaEquipe(stats, time, recorte.mapa, contam),
      bombs: bombsDaEquipe(stats, time, recorte),
      liga: ligaDaEquipe(stats, time, todos),
      jogadores: linhasDosJogadores(stats, recorte, time).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)),
    }),
    [stats, time, recorte, contam, todos],
  );
  if (contas.numeros.geral.n === 0) {
    return (
      <Vazio titulo={t(T.semTimeNoFiltro)} icone={<LogoDaFonte src={stats.times[time]!.logo} nome={time} />} acao={<Botao variante="primario" onClick={() => mudar(SEM_FILTROS)}>{t(F.limpar)}</Botao>}>
        {time}
      </Vazio>
    );
  }
  return (
    <Grade
      className="g-mapa st-time"
      molde={MOLDE}
      quadros={[
        ['h', 'stats.times', <div className="a-mhero"><Heroi stats={stats} escolhas={escolhas} {...contas} /></div>],
        ['k', 'stats.times', <div className="g-numeros"><Numeros numeros={contas.numeros} eventos={contas.eventos} /></div>],
        ['r', 'stats.times', <Mapas mapas={contas.mapas} escolhas={escolhas} />],
        ['b', 'stats.bombsites', <Bombs bombs={contas.bombs} um={recorte.mapa !== ''} cobre={cobertura(stats, 'bombs', recorte, time)} />],
        ['g', 'stats.times', <PorEvento numeros={contas.numeros} eventos={contas.eventos} />],
        ['n', 'stats.operadores', <Bans stats={stats} escolhas={escolhas} jogados={contas.numeros.ganhos + contas.numeros.perdidos} />],
        [
          'j',
          'stats.jogadores',
          <Dobra classe="g-jogs" titulo={t(T.abaJogadores)} {...(contas.jogadores.length > 0 && { resumo: contas.jogadores.map((j) => j.nome).join(', ') })} icone={<IconeJogadores />}>
            <JogadoresDoTime linhas={contas.jogadores} />
          </Dobra>,
        ],
        [
          'o',
          'stats.operadores',
          <Dobra classe="g-ops" titulo={t(T.abaOperadores)} resumo={`${t(I.ataque)} / ${t(I.defesa)}`} icone={<IconeDefesa />}>
            <ListasDeOperadores stats={stats} recorte={recorte} time={time} />
          </Dobra>,
        ],
      ]}
    />
  );
}

// ---------------------------------------------------------------- a resposta e os números

function Heroi({ stats, escolhas, numeros, eventos, liga }: { stats: Stats; escolhas: Escolhas; numeros: NumerosDaEquipe; eventos: readonly EventoDaEquipe[]; liga: string }) {
  const t = useT();
  const { lingua } = useLingua();
  const { time, recorte, marcados, para } = escolhas;
  const { geral, ganhos, perdidos } = numeros;
  const noRanking = useMemo(() => {
    // o bomb do Ranking continua no endereço, e esta tela é do mapa inteiro
    const lista = rankingDeTimes(stats, { ...recorte, bomb: '' });
    const naDisputa = disputar(lista, 'geral', minimoDeRounds(lista, 'geral', false));
    return { lugar: naDisputa.find((x) => x.nome === time)?.lugar ?? null, total: naDisputa.filter((x) => x.lugar !== null).length };
  }, [stats, recorte, time]);
  const ultimos = eventos.slice(-ULTIMOS).reverse();
  const mapa = recorte.mapa ? nomeDoMapa(recorte.mapa) : '';
  return (
    <section className="principal g-mhero" aria-label={time}>
      <Capa mapa={recorte.mapa} titulo={time} sub={[liga, mapa].filter(Boolean).join(', ')} logo={<LogoDaFonte src={stats.times[time]!.logo} nome={time} tamanho="grande" />} />
      <div className="m-geral">
        <div>
          <Anel raio={86} espessura={16} partes={[{ cor: 'w', v: geral.w }, { cor: 'l', v: geral.n - geral.w }]} rotulo={`${t(T.winrate)}: ${porCento(geral.valor, 0, lingua)}, ${t(T.nRounds, { n: geral.n })}`}>
            <span>{t(T.winrate)}</span>
            <b>
              <Grande valor={geral.valor} />
            </b>
            <span>{t(T.nRounds, { n: geral.n })}</span>
          </Anel>
          <div>
            <ul className="m-wdl">
              <li className="w">
                <span className="m-res"><b>{ganhos}</b><span>{t(T.mapasGanhos)}</span></span>
              </li>
              <li className="l">
                <span className="m-res"><b>{perdidos}</b><span>{t(T.mapasPerdidos)}</span></span>
              </li>
              <li>
                <Link className="m-res st-posicao" para={para({ aba: '', bomb: '', lado: '', ordem: '' })} title={t(T.timesPorWinrate)}>
                  {noRanking.lugar === null ? <span className="st-sem-lugar">{t(T.foraDoRanking)}</span> : <><b>{t(T.posicao, { n: noRanking.lugar })}</b><span>{t(T.deTimes, { total: noRanking.total })}</span></>}
                  <IconeChevron />
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
      <div className="m-ult">
        <h3>{ultimos.length === 1 ? t(T.ultimoEvento) : t(T.ultimosEventos, { n: ultimos.length })}</h3>
        <ol>
          {ultimos.map(({ evento, geral: doEvento, ganhos: w, perdidos: l }) => (
            <li key={evento.slug}>
              <Link className="st-do-evento" parada para={para({ eventos: marcados === evento.slug ? '' : evento.slug, etapa: '', inicio: '', fim: '' })} aria-current={marcados === evento.slug || undefined}>
                <span className="m-adv">
                  <span>{evento.nome}</span>
                  <small>{evento.liga || t(T.internacionais)}</small>
                </span>
                <span className="st-placar">
                  <Par ganhos={w} perdidos={l} /> <small>{t(T.palavraMapas)}</small>
                </span>
                <b>{porCento(doEvento.valor, 0, lingua)}</b>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Numeros({ numeros, eventos }: { numeros: NumerosDaEquipe; eventos: readonly EventoDaEquipe[] }) {
  const t = useT();
  const { atk, def, ganhos, perdidos } = numeros;
  const deMapas = (e: NumerosDaEquipe) => e.ganhos + e.perdidos;
  const decididos = deMapas(numeros);
  const rotulo = t(T.tendencia);
  const tendencia = (lado: 'atk' | 'def') => eventos.filter((e) => e[lado].n > 0).map((e) => e[lado].valor);
  return (
    <div className="g-kpis">
      <CartaoNumero cor="atk" icone={<IconeAtaque />} titulo={t(I.winrateAtaque)} valor={atk.n ? <Grande valor={atk.valor} /> : '-'} tendencia={tendencia('atk')} rotuloDaTendencia={rotulo} rodape={t(I.deRounds, { w: atk.w, n: atk.n })} />
      <CartaoNumero cor="def" icone={<IconeDefesa />} titulo={t(I.winrateDefesa)} valor={def.n ? <Grande valor={def.valor} /> : '-'} tendencia={tendencia('def')} rotuloDaTendencia={rotulo} rodape={t(I.deRounds, { w: def.w, n: def.n })} />
      <CartaoNumero
        cor="mapas"
        icone={<IconeMapas />}
        titulo={t(I.winrateDeMapas)}
        valor={decididos ? <Grande valor={ganhos / decididos} /> : '-'}
        tendencia={eventos.filter((e) => deMapas(e) > 0).map((e) => e.ganhos / deMapas(e))}
        rotuloDaTendencia={rotulo}
        rodape={t(T.deMapas, { w: ganhos, n: ganhos + perdidos })}
      />
    </div>
  );
}

// ---------------------------------------------------------------- os mapas

const DE_WINRATE = { ascending: M.menorPrimeiro, descending: M.maiorPrimeiro } as const;
const SETAS = ['mapa', 'scrims', 'atk', 'def', 'winrate'] as const;
type Seta = (typeof SETAS)[number];
// os nomes das colunas são os do ranking da tela Maps: o desenho é o mesmo
const TITULOS: Record<Seta, TituloComSeta> = {
  mapa: { nome: T.mapa, sentidos: { ascending: V.aZ, descending: V.zA }, texto: true },
  scrims: { nome: T.mapas, sentidos: { ascending: T.menosMapas, descending: T.maisMapas } },
  atk: { nome: M.winrateAtaque, curto: I.atq, sentidos: DE_WINRATE },
  def: { nome: M.winrateDefesa, curto: I.def, sentidos: DE_WINRATE },
  winrate: { nome: M.winrateGeral, curto: I.geral, sentidos: DE_WINRATE },
};
const PADRAO = { id: 'winrate', sentido: 'descending' } as const;
const valorDa = (seta: string) => (m: MapaDaEquipe): number | string | null =>
  seta === 'mapa' ? nomeDoMapa(m.mapa) : seta === 'scrims' ? (m.ganhos + m.perdidos ? m.ganhos / (m.ganhos + m.perdidos) : null) : ((x: Taxa) => (x.n ? x.valor : null))(m[seta === 'atk' || seta === 'def' ? seta : 'geral']);

function DoLado({ lado, taxa }: { lado: 'atk' | 'def'; taxa: Taxa }) {
  const poucos = taxa.n < PISO.mapa;
  const t = useT();
  const { lingua } = useLingua();
  return (
    <span className={classes('rk-lado rk-win', lado, poucos && 'fraco')} title={taxa.n > 0 ? t(I.deRounds, { w: taxa.w, n: taxa.n }) : undefined}>
      <span className="so-leitor">{t(TITULOS[lado].nome)} </span>
      <b>{taxa.n > 0 ? porCento(taxa.valor, 0, lingua) : '-'}</b>
      {taxa.n > 0 ? <Trilho valor={taxa.valor} cor={lado} /> : <span className="trilho" />}
    </span>
  );
}

/** Os mapas do time, do melhor para o pior. Tocar num deles é escolher o mapa no filtro; os outros continuam no lugar, apagados. */
function Mapas({ mapas, escolhas }: { mapas: readonly MapaDaEquipe[]; escolhas: Escolhas }) {
  const t = useT();
  const { lingua } = useLingua();
  const { recorte, para, ordem: pedida, mudar } = escolhas;
  const ordem = lerOrdem(pedida, SETAS, PADRAO);
  const daOrdem = ordem.id === 'atk' || ordem.id === 'def' ? ordem.id : 'geral';
  const poucos = (m: MapaDaEquipe) => m[daOrdem].n > 0 && m[daOrdem].n < PISO.mapa;
  const emOrdem = ordenarLinhas(mapas, valorDa(ordem.id), ordem.sentido);
  // o que foi pouco jogado não disputa: fica depois dos outros, e o que não foi jogado, no fim
  const linhas = ordem.id === 'mapa' ? emOrdem : [...emOrdem.filter((m) => m.geral.n > 0 && !poucos(m)), ...emOrdem.filter(poucos), ...emOrdem.filter((m) => m.geral.n === 0)];
  return (
    <section className="cartao g-rank">
      <div className="cab">
        <h2>{t(I.mapasPorWinrate)}</h2>
      </div>
      <div className="rk-lista ve-winrate">
        <TitulosComSeta classe="rk-titulos" setas={SETAS} titulos={TITULOS} ordem={ordem} aoOrdenar={(o) => mudar({ ordem: escreverOrdem(o) === escreverOrdem(PADRAO) ? '' : escreverOrdem(o) })} />
        <ol>
          {linhas.map((m) => {
            const marcado = m.mapa === recorte.mapa;
            const nome = nomeDoMapa(m.mapa);
            const joga = m.geral.n > 0;
            const placar = t(T.vd, { w: m.ganhos, l: m.perdidos });
            const cor = m.geral.n >= PISO.mapa ? (m.geral.valor >= 0.5 ? 'bom' : 'ruim') : undefined;
            const linha = (
              <>
                <Miniatura mapa={nome} />
                <span className="rk-nome">
                  <strong>{nome}</strong>
                  <span className="rk-ved">{placar}</span>
                  {poucos(m) && <em>{daOrdem === 'geral' ? t(T.abaixoDoMinimo, { n: PISO.mapa }) : t(I.poucosNoLado, { n: PISO.mapa, lado: t(daOrdem === 'atk' ? I.atq : I.def) })}</em>}
                </span>
                <span className="rk-scrims">
                  <span>{placar}</span>
                  <BarraDividida classe="wdl-barra" partes={[{ cor: 'w', nome: t(I.vitoria), v: m.ganhos }, { cor: 'l', nome: t(I.derrota), v: m.perdidos }]} />
                </span>
                <DoLado lado="atk" taxa={m.atk} />
                <DoLado lado="def" taxa={m.def} />
                <span className="rk-lado rk-win geral" title={joga ? t(I.deRounds, { w: m.geral.w, n: m.geral.n }) : undefined}>
                  <span className="so-leitor">{t(M.winrateGeral)} </span>
                  <b className={classes('rk-pct', cor ?? 'fraco')}>{joga ? porCento(m.geral.valor, 0, lingua) : '-'}</b>
                  {joga ? <Trilho valor={m.geral.valor} cor={cor} /> : <span className="trilho" />}
                </span>
              </>
            );
            return (
              <li key={m.mapa} className={classes(recorte.mapa !== '' && !marcado && 'apagado')}>
                {joga ? (
                  <Link className="rk-linha" parada para={para({ mapa: marcado ? '' : m.mapa })} aria-current={marcado || undefined}>
                    {linha}
                  </Link>
                ) : (
                  <span className="rk-linha">{linha}</span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- os bombs

const ROTULO = { atk: [M.melhorAtk, M.piorAtk], def: [M.melhorDef, M.piorDef] } as const;
/** Com todos os mapas, quantos bombs de cada lado. */
const BOMBS_ANTES = 5;

function Destaque({ bomb, lado, tipo, um }: { bomb: BombDaEquipe; lado: 'atk' | 'def'; tipo: 'bom' | 'ruim'; um: boolean }) {
  const t = useT();
  const taxa = bomb[lado];
  const rounds = t(I.deRounds, { w: taxa.w, n: taxa.n });
  return (
    <div className={`dq ${tipo}`}>
      <span className="dq-rot">{t(ROTULO[lado][tipo === 'bom' ? 0 : 1])}</span>
      <strong>{nomeDoBomb(bomb.bomb).nome}</strong>
      <span className="dq-lado">{um ? rounds : `${nomeDoMapa(bomb.mapa)}, ${rounds}`}</span>
      <b>
        <Grande valor={taxa.valor} />
      </b>
    </div>
  );
}

function BombsDoLado({ bombs, lado, um }: { bombs: readonly BombDaEquipe[]; lado: 'atk' | 'def'; um: boolean }) {
  const t = useT();
  const { lingua } = useLingua();
  const jogados = bombs.filter((b) => b[lado].n > 0).sort((a, b) => b[lado].n - a[lado].n);
  const minimo = minimoEntre(jogados.map((b) => b[lado].n), PISO.bomb);
  const naDisputa = jogados.filter((b) => b[lado].n >= minimo).sort((a, b) => b[lado].valor - a[lado].valor);
  const [melhor, pior] = [naDisputa[0], naDisputa.length > 1 ? naDisputa.at(-1) : undefined];
  return (
    <section className={`b-lado ${lado}`} aria-label={t(lado === 'atk' ? I.ataque : I.defesa)}>
      <h3 className={`lado-tag ${lado}`}>{t(lado === 'atk' ? I.ataque : I.defesa)}</h3>
      <div className="destaques">
        {melhor ? <Destaque bomb={melhor} lado={lado} tipo="bom" um={um} /> : <p className="sem-grafico">{t(T.nenhumBomb, { n: minimo })}</p>}
        {pior && <Destaque bomb={pior} lado={lado} tipo="ruim" um={um} />}
      </div>
      <div className="b-lista">
        <ListaDeBombs bombs={jogados} lado={lado} um={um} lingua={lingua} />
      </div>
    </section>
  );
}

function ListaDeBombs({ bombs, lado, um, lingua }: { bombs: readonly BombDaEquipe[]; lado: 'atk' | 'def'; um: boolean; lingua: ReturnType<typeof useLingua>['lingua'] }) {
  const t = useT();
  const linha = (b: BombDaEquipe) => {
    const { nome, andar } = nomeDoBomb(b.bomb);
    const mapa = nomeDoMapa(b.mapa);
    const { w, n, valor } = b[lado];
    return (
      <li key={`${b.mapa}|${b.bomb}`}>
        <Miniatura mapa={mapa} />
        <span className="b-nome">
          <strong>{nome}</strong>
          <span>{um ? andar : mapa}</span>
        </span>
        <span className="b-rounds">{n}</span>
        <Trilho valor={valor} cor={lado} />
        <span className="b-win">
          <b>{porCento(valor, 0, lingua)}</b>
          <small>
            <Par ganhos={w} perdidos={n - w} />
          </small>
        </span>
      </li>
    );
  };
  return (
    <ComTodos itens={bombs} antes={um ? bombs.length : BOMBS_ANTES} mais={t(M.osNBombs, { n: bombs.length })} menos={t(M.menosBombs)}>
      {(aVista) => (
        <>
          <div className="b-titulos st-b-titulos" aria-hidden="true">
            <span>{t(T.bombsite)}</span>
            <span>{t(T.rounds)}</span>
            <span>{t(T.winrate)}</span>
          </div>
          <ul className="bombs tudo">{aVista.map(linha)}</ul>
        </>
      )}
    </ComTodos>
  );
}

function Bombs({ bombs, um, cobre }: { bombs: readonly BombDaEquipe[]; um: boolean; cobre: Cobertura | null }) {
  const t = useT();
  return (
    <section className="cartao g-bombs">
      <div className="cab">
        <h2>{t(T.abaBombsites)}</h2>
      </div>
      <OQueCobre cobre={cobre} />
      {bombs.every((b) => b.atk.n + b.def.n === 0) ? (
        <p className="sem-grafico">{t(T.semBombs)}</p>
      ) : (
        <div className="b-lados">
          <BombsDoLado bombs={bombs} lado="atk" um={um} />
          <BombsDoLado bombs={bombs} lado="def" um={um} />
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- os eventos e os bans

function PorEvento({ numeros, eventos }: { numeros: NumerosDaEquipe; eventos: readonly EventoDaEquipe[] }) {
  const t = useT();
  const { lingua } = useLingua();
  const { atk, def } = numeros;
  const serie = (lado: 'atk' | 'def', nome: string): Serie => ({
    cor: lado,
    nome,
    valores: eventos.map((e) => (e[lado].n > 0 ? e[lado].valor : null)),
    dicas: eventos.map((e) => t(I.dicaDoTempo, { quando: e.evento.inteiro, lado: nome, pct: porCento(e[lado].valor, 0, lingua), w: e[lado].w, n: e[lado].n })),
  });
  return (
    <Dobra
      titulo={t(T.porEvento)}
      classe="g-graf"
      aberto
      extra={
        <p className="legenda">
          <span className="atk">
            {t(I.ataque)} <b>{porCento(atk.valor, 0, lingua)}</b>
          </span>
          <span className="def">
            {t(I.defesa)} <b>{porCento(def.valor, 0, lingua)}</b>
          </span>
        </p>
      }
    >
      {eventos.length > 1 ? (
        <Grafico series={[serie('atk', t(I.ataque)), serie('def', t(I.defesa))]} xs={eventos.map((e) => e.evento.curto)} rotulo={t(T.porEvento)} formatarY={(v) => porCento(v, 0, lingua)} />
      ) : (
        <p className="sem-grafico">{t(T.semEventos)}</p>
      )}
    </Dobra>
  );
}

function Bans({ stats, escolhas, jogados }: { stats: Stats; escolhas: Escolhas; jogados: number }) {
  const t = useT();
  const { lingua } = useLingua();
  const { recorte, time } = escolhas;
  const banidos = useMemo(() => {
    const doLado = (lado: 'Attack' | 'Defense') => linhasDosOperadores(stats, lado, recorte, time).filter((o) => o.bans > 0).sort((a, b) => b.bans - a.bans).slice(0, BANIDOS);
    return { atk: doLado('Attack'), def: doLado('Defense') };
  }, [stats, recorte, time]);
  return (
    <Dobra classe="g-bans" titulo={t(T.bans)} icone={<IconeCadeado />} resumo={`${t(I.ataque)} / ${t(I.defesa)}`}>
      <div className="st-bans">
        {(['atk', 'def'] as const).map((lado) => (
          <section key={lado}>
            <h3 className={`lado-tag ${lado}`}>{t(lado === 'atk' ? T.atacantesBanidos : T.defensoresBanidos)}</h3>
            {banidos[lado].length === 0 ? (
              <p className="nota">{t(T.semBans)}</p>
            ) : (
              <ul>
                {banidos[lado].map(({ nome, bans }) => (
                  <li key={nome} title={t(T.nDeMapas, { op: nome, n: bans, total: jogados })}>
                    <OperadorDaFonte nome={nome} />
                    <Trilho valor={bans / Math.max(1, jogados)} cor={lado} />
                    <b>{porCento(bans / Math.max(1, jogados), 0, lingua)}</b>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </Dobra>
  );
}

function JogadoresDoTime({ linhas }: { linhas: readonly LinhaDeJogador[] }) {
  const t = useT();
  if (linhas.length === 0) return <p className="sem-grafico">{t(T.semJogadores)}</p>;
  return (
    <>
      <p className="nota sub">{t(T.jogadoresDeAntes)}</p>
      <TabelaDeJogadores linhas={linhas} minimo={PISO.mapa} />
    </>
  );
}
