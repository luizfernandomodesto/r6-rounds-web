import { useMemo, useState } from 'react';
import { Cabeca } from '../../componentes/Cabeca';
import { Escolha } from '../../componentes/Campo';
import { Carregando, Erro } from '../../componentes/Estados';
import { logoDoOperadorPorNome } from '../../componentes/operadores';
import { Tabela, type Coluna } from '../../componentes/Tabela';
import { useT } from '../../nucleo/lingua';
import { usePedido } from '../../nucleo/usePedido';
import { statsPage as T } from '../../textos/statsPage';

const TODOS = '';
const POR_VEZ = 50;

type Aba = 'times' | 'bombsites' | 'jogadores' | 'operadores';
const ABAS: readonly Aba[] = ['times', 'bombsites', 'jogadores', 'operadores'];

interface Filtros {
  mapa: string;
  evento: string;
  time: string;
  operador: string;
  lado: string;
  aba: Aba;
}

interface StatsData {
  meta: {
    mapas: string[];
    eventos: string[];
    total_times: number;
    total_jogadores: number;
    total_operadores: number;
  };
  times: Record<string, TimeData>;
  jogadores: Record<string, JogadorData>;
  operadores: Record<string, OpData>;
  bombsites: Record<string, Record<string, BombsiteData>>;
}

interface TimeData {
  slug: string;
  logo: string;
  mapas: Record<string, Record<string, TimeStats>>;
}

interface TimeStats {
  atk_wins: number;
  atk_total: number;
  def_wins: number;
  def_total: number;
  maps: number;
  total_rounds: number;
  total_wins: number;
  winrate: number | null;
  atk_winrate: number | null;
  def_winrate: number | null;
}

interface JogadorData {
  id: string;
  nome: string;
  time: string;
  logo: string;
  foto: string;
  mapas: Record<string, Record<string, JogadorStats>>;
}

interface JogadorStats {
  kills: number;
  deaths: number;
  rounds: number;
  kpr: number | null;
  kost_pct: number | null;
  hs_pct: number | null;
  plants: number;
  clutches: number;
}

interface OpData {
  picks: Record<string, Record<string, OpPicks>>;
  bans: Record<string, Record<string, OpBans>>;
}

interface OpPicks {
  Attack?: { picks: number; wins: number; winrate: number | null };
  Defense?: { picks: number; wins: number; winrate: number | null };
  por_time?: Record<string, Record<string, { picks: number; wins: number }>>;
}

interface OpBans {
  total?: number;
  lado?: string;
  por_time?: Record<string, number>;
}

interface BombsiteData {
  global: Record<string, { rounds: number; def_wins: number; atk_wins: number; def_winrate: number | null; atk_winrate: number | null }>;
  por_time: Record<string, Record<string, Record<string, { rounds: number; wins: number; winrate: number | null }>>>;
}

function n(v: number | null | undefined): string {
  return v === null || v === undefined ? '—' : String(v);
}

function pct(v: number | null | undefined): string {
  return v === null || v === undefined ? '—' : `${v}%`;
}

function LogoTime({ src, alt }: { src: string; alt: string }) {
  if (!src) return null;
  return <img className="st-logo" src={src} alt={alt} width={22} height={22} loading="lazy" decoding="async" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />;
}

function LogoOp({ nome }: { nome: string }) {
  const src = logoDoOperadorPorNome(nome);
  if (!src) return null;
  return <img className="st-logo" src={src} alt="" width={22} height={22} loading="lazy" decoding="async" />;
}

function somaTime(dados: TimeData, mapa: string, evento: string): TimeStats | null {
  const acum: TimeStats = { atk_wins: 0, atk_total: 0, def_wins: 0, def_total: 0, maps: 0, total_rounds: 0, total_wins: 0, winrate: null, atk_winrate: null, def_winrate: null };
  const mapas = mapa !== TODOS ? (mapa in dados.mapas ? { [mapa]: dados.mapas[mapa]! } : {}) : dados.mapas;
  for (const [, evts] of Object.entries(mapas)) {
    const eventsList = evento !== TODOS ? (evento in evts ? { [evento]: evts[evento]! } : {}) : evts;
    for (const [, s] of Object.entries(eventsList)) {
      acum.atk_wins += s.atk_wins ?? 0;
      acum.atk_total += s.atk_total ?? 0;
      acum.def_wins += s.def_wins ?? 0;
      acum.def_total += s.def_total ?? 0;
      acum.maps += s.maps ?? 0;
      acum.total_rounds += s.total_rounds ?? 0;
      acum.total_wins += s.total_wins ?? 0;
    }
  }
  if (acum.total_rounds === 0) return null;
  acum.winrate = Math.round((acum.total_wins / acum.total_rounds) * 1000) / 10;
  acum.atk_winrate = acum.atk_total > 0 ? Math.round((acum.atk_wins / acum.atk_total) * 1000) / 10 : null;
  acum.def_winrate = acum.def_total > 0 ? Math.round((acum.def_wins / acum.def_total) * 1000) / 10 : null;
  return acum;
}

function somaJogador(dados: JogadorData, mapa: string, evento: string): JogadorStats | null {
  const acum = { kills: 0, deaths: 0, rounds: 0, plants: 0, clutches: 0, headshots: 0, gadget_kills: 0, kost_sum: 0, kost_weight: 0 };
  const mapas = mapa !== TODOS ? (mapa in dados.mapas ? { [mapa]: dados.mapas[mapa]! } : {}) : dados.mapas;
  for (const [, evts] of Object.entries(mapas)) {
    const eventsList = evento !== TODOS ? (evento in evts ? { [evento]: evts[evento]! } : {}) : evts;
    for (const [, s] of Object.entries(eventsList)) {
      const raw = s as unknown as Record<string, number>;
      acum.kills += raw.kills ?? 0;
      acum.deaths += raw.deaths ?? 0;
      acum.rounds += raw.rounds ?? 0;
      acum.plants += raw.plants ?? 0;
      acum.clutches += raw.clutches ?? 0;
      acum.headshots += raw.headshots ?? 0;
      acum.gadget_kills += raw.gadget_kills ?? 0;
      acum.kost_sum += raw.kost_sum ?? 0;
      acum.kost_weight += raw.kost_weight ?? 0;
    }
  }
  if (acum.rounds === 0) return null;
  const realKills = acum.kills - acum.gadget_kills;
  const kost = acum.kost_weight > 0 ? acum.kost_sum / acum.kost_weight : null;
  return {
    kills: acum.kills,
    deaths: acum.deaths,
    rounds: acum.rounds,
    kpr: Math.round((acum.kills / acum.rounds) * 100) / 100,
    kost_pct: kost !== null ? Math.round((kost <= 1 ? kost * 100 : kost)) : null,
    hs_pct: realKills > 0 ? Math.round((acum.headshots / realKills) * 1000) / 10 : null,
    plants: acum.plants,
    clutches: acum.clutches,
  };
}

interface TimeLinha { nome: string; logo: string; dados: TimeStats }
interface JogadorLinha { chave: string; nome: string; time: string; logo: string; dados: JogadorStats }
interface BombLinha { mapa: string; site: string; rounds: number; atkWins: number; defWins: number; atkWr: number | null; defWr: number | null }
interface OpLinha { nome: string; picks: number; bans: number; pickWins: number; presenca: number; pickWr: number | null }

export function Stats() {
  const t = useT();
  const { resposta, erro, recarregar } = usePedido<StatsData>('/api/stats');
  const [filtros, setFiltros] = useState<Filtros>({ mapa: TODOS, evento: TODOS, time: TODOS, operador: TODOS, lado: TODOS, aba: 'times' });
  const [mostrar, setMostrar] = useState(POR_VEZ);
  const filtrar = (mudou: Partial<Filtros>) => { setFiltros((f) => ({ ...f, ...mudou })); setMostrar(POR_VEZ); };

  const opcoes = useMemo(() => {
    if (!resposta) return null;
    const mapas = resposta.meta.mapas.slice().sort();
    const eventos = resposta.meta.eventos.slice().sort();
    const times = Object.keys(resposta.times).sort();
    const operadores = Object.keys(resposta.operadores).sort();
    return { mapas, eventos, times, operadores };
  }, [resposta]);

  const cabeca = (sub?: string) => <Cabeca titulo={t(T.titulo)} sub={sub} />;

  if (!resposta) {
    return (
      <>
        {cabeca()}
        {erro ? <Erro erro={erro} aoTentar={recarregar} /> : <Carregando />}
      </>
    );
  }

  if (!opcoes) return null;
  const { aba, mapa, evento, time, lado } = filtros;

  return (
    <>
      <Cabeca titulo={t(T.titulo)}>
        <div className="cabeca-f st-filtros">
          <nav className="st-abas" aria-label={t(T.titulo)}>
            {ABAS.map((a) => (
              <button key={a} type="button" className={a === aba ? 'ativo' : undefined} onClick={() => filtrar({ aba: a })}>
                {t(T[`aba${a[0]!.toUpperCase()}${a.slice(1)}` as keyof typeof T])}
              </button>
            ))}
          </nav>
          <Escolha rotulo={t(T.mapa)} valor={mapa} ligada={mapa !== TODOS} opcoes={[{ valor: TODOS, nome: t(T.todosOsMapas) }, ...opcoes.mapas.map((m) => ({ valor: m, nome: m }))]} aoMudar={(v) => filtrar({ mapa: v })} />
          <Escolha rotulo={t(T.evento)} valor={evento} ligada={evento !== TODOS} opcoes={[{ valor: TODOS, nome: t(T.todosOsEventos) }, ...opcoes.eventos.map((e) => ({ valor: e, nome: e }))]} aoMudar={(v) => filtrar({ evento: v })} />
          {(aba === 'jogadores' || aba === 'times' || aba === 'bombsites') && (
            <Escolha rotulo={t(T.time)} valor={time} ligada={time !== TODOS} opcoes={[{ valor: TODOS, nome: t(T.todosOsTimes) }, ...opcoes.times.map((tm) => ({ valor: tm, nome: tm }))]} aoMudar={(v) => filtrar({ time: v })} />
          )}
          {aba === 'operadores' && (
            <Escolha rotulo={t(T.operador)} valor={filtros.operador} ligada={filtros.operador !== TODOS} opcoes={[{ valor: TODOS, nome: t(T.todosOsOperadores) }, ...opcoes.operadores.map((o) => ({ valor: o, nome: o }))]} aoMudar={(v) => filtrar({ operador: v })} />
          )}
          <Escolha rotulo={t(T.lado)} valor={lado} ligada={lado !== TODOS} opcoes={[{ valor: TODOS, nome: t(T.todosOsLados) }, { valor: 'Attack', nome: t(T.ataque) }, { valor: 'Defense', nome: t(T.defesa) }]} aoMudar={(v) => filtrar({ lado: v })} />
        </div>
      </Cabeca>
      {erro && <Erro erro={erro} aoTentar={recarregar} />}
      {aba === 'times' && <AbaTimes dados={resposta} mapa={mapa} evento={evento} time={time} lado={lado} mostrar={mostrar} setMostrar={setMostrar} />}
      {aba === 'bombsites' && <AbaBombsites dados={resposta} mapa={mapa} evento={evento} time={time} lado={lado} mostrar={mostrar} setMostrar={setMostrar} />}
      {aba === 'jogadores' && <AbaJogadores dados={resposta} mapa={mapa} evento={evento} time={time} mostrar={mostrar} setMostrar={setMostrar} />}
      {aba === 'operadores' && <AbaOperadores dados={resposta} mapa={mapa} evento={evento} operador={filtros.operador} lado={lado} mostrar={mostrar} setMostrar={setMostrar} />}
    </>
  );
}

interface AbaProps { dados: StatsData; mapa: string; evento: string; mostrar: number; setMostrar: (f: (n: number) => number) => void }

function AbaTimes({ dados, mapa, evento, time, lado, mostrar, setMostrar }: AbaProps & { time: string; lado: string }) {
  const t = useT();
  const linhas = useMemo(() => {
    const out: TimeLinha[] = [];
    const entries = time !== TODOS ? (time in dados.times ? [[time, dados.times[time]!]] as [string, TimeData][] : []) : Object.entries(dados.times);
    for (const [nome, td] of entries) {
      const soma = somaTime(td, mapa, evento);
      if (!soma) continue;
      out.push({ nome, logo: td.logo ?? '', dados: soma });
    }
    return out;
  }, [dados, mapa, evento, time]);

  const colunas: Coluna<TimeLinha>[] = useMemo(() => {
    const base: Coluna<TimeLinha>[] = [
      { id: 'nome', titulo: t(T.nomeDoTime), valor: (l) => l.nome, celula: (l) => <><LogoTime src={l.logo} alt={l.nome} />{l.nome}</>, texto: true },
      { id: 'maps', titulo: t(T.partidas), valor: (l) => l.dados.maps, celula: (l) => n(l.dados.maps) },
      { id: 'rounds', titulo: t(T.rounds), valor: (l) => l.dados.total_rounds, celula: (l) => n(l.dados.total_rounds) },
      { id: 'wr', titulo: t(T.winrate), valor: (l) => l.dados.winrate ?? -1, celula: (l) => pct(l.dados.winrate) },
    ];
    if (lado === '' || lado === 'Attack') base.push({ id: 'atkwr', titulo: t(T.atkWinrate), valor: (l) => l.dados.atk_winrate ?? -1, celula: (l) => pct(l.dados.atk_winrate) });
    if (lado === '' || lado === 'Defense') base.push({ id: 'defwr', titulo: t(T.defWinrate), valor: (l) => l.dados.def_winrate ?? -1, celula: (l) => pct(l.dados.def_winrate) });
    return base;
  }, [t, lado]);

  if (linhas.length === 0) return <p className="nota st-nota">{t(T.nenhumNoFiltro)}</p>;
  return (
    <>
      <Tabela colunas={colunas} linhas={linhas.slice(0, mostrar)} chave={(l) => l.nome} rotulo={t(T.abaTimes)} inicial={{ id: 'rounds', sentido: 'descending' }} classe="mapas" />
      {linhas.length > mostrar && <button type="button" className="botao st-mais" onClick={() => setMostrar((x) => x + POR_VEZ)}>{t(T.mostrarMais)}</button>}
    </>
  );
}

function AbaBombsites({ dados, mapa, evento, time, lado, mostrar, setMostrar }: AbaProps & { time: string; lado: string }) {
  const t = useT();
  const linhas = useMemo(() => {
    const out: BombLinha[] = [];
    const mapas = mapa !== TODOS ? (mapa in dados.bombsites ? { [mapa]: dados.bombsites[mapa]! } : {}) : dados.bombsites;
    for (const [slug, sites] of Object.entries(mapas)) {
      for (const [siteName, siteData] of Object.entries(sites)) {
        if (time !== TODOS) {
          const porTime = siteData.por_time[time];
          if (!porTime) continue;
          let atkR = 0, atkW = 0, defR = 0, defW = 0;
          for (const [ev, sides] of Object.entries(porTime)) {
            if (evento !== TODOS && ev !== evento) continue;
            if (sides.Attack) { atkR += sides.Attack.rounds ?? 0; atkW += sides.Attack.wins ?? 0; }
            if (sides.Defense) { defR += sides.Defense.rounds ?? 0; defW += sides.Defense.wins ?? 0; }
          }
          const rnds = atkR + defR;
          if (rnds === 0) continue;
          if (lado === 'Attack' && atkR === 0) continue;
          if (lado === 'Defense' && defR === 0) continue;
          out.push({ mapa: slug, site: siteName, rounds: rnds, atkWins: atkW, defWins: defW, atkWr: atkR > 0 ? Math.round((atkW / atkR) * 1000) / 10 : null, defWr: defR > 0 ? Math.round((defW / defR) * 1000) / 10 : null });
        } else {
          let rnds = 0, aw = 0, dw = 0;
          for (const [ev, v] of Object.entries(siteData.global)) {
            if (evento !== TODOS && ev !== evento) continue;
            rnds += v.rounds ?? 0;
            aw += v.atk_wins ?? 0;
            dw += v.def_wins ?? 0;
          }
          if (rnds === 0) continue;
          out.push({ mapa: slug, site: siteName, rounds: rnds, atkWins: aw, defWins: dw, atkWr: rnds > 0 ? Math.round((aw / rnds) * 1000) / 10 : null, defWr: rnds > 0 ? Math.round((dw / rnds) * 1000) / 10 : null });
        }
      }
    }
    return out;
  }, [dados, mapa, evento, time, lado]);

  const colunas: Coluna<BombLinha>[] = useMemo(() => {
    const base: Coluna<BombLinha>[] = [
      { id: 'site', titulo: t(T.bombsite), valor: (l) => `${l.mapa} ${l.site}`, celula: (l) => <><strong>{l.site}</strong> <small>{l.mapa}</small></>, texto: true },
      { id: 'rounds', titulo: t(T.rounds), valor: (l) => l.rounds, celula: (l) => n(l.rounds) },
    ];
    if (lado === '' || lado === 'Attack') base.push({ id: 'atkwr', titulo: t(T.atkWinrate), valor: (l) => l.atkWr ?? -1, celula: (l) => pct(l.atkWr) });
    if (lado === '' || lado === 'Defense') base.push({ id: 'defwr', titulo: t(T.defWinrate), valor: (l) => l.defWr ?? -1, celula: (l) => pct(l.defWr) });
    return base;
  }, [t, lado]);

  if (linhas.length === 0) return <p className="nota st-nota">{t(T.nenhumNoFiltro)}</p>;
  return (
    <>
      <Tabela colunas={colunas} linhas={linhas.slice(0, mostrar)} chave={(l) => `${l.mapa}:${l.site}`} rotulo={t(T.abaBombsites)} inicial={{ id: 'rounds', sentido: 'descending' }} classe="mapas" />
      {linhas.length > mostrar && <button type="button" className="botao st-mais" onClick={() => setMostrar((x) => x + POR_VEZ)}>{t(T.mostrarMais)}</button>}
    </>
  );
}

function AbaJogadores({ dados, mapa, evento, time, mostrar, setMostrar }: AbaProps & { time: string }) {
  const t = useT();
  const linhas = useMemo(() => {
    const out: JogadorLinha[] = [];
    for (const [chave, jd] of Object.entries(dados.jogadores)) {
      if (time !== TODOS && jd.time !== time) continue;
      const soma = somaJogador(jd, mapa, evento);
      if (!soma) continue;
      out.push({ chave, nome: jd.nome, time: jd.time, logo: jd.logo ?? '', dados: soma });
    }
    return out;
  }, [dados, mapa, evento, time]);

  const colunas: Coluna<JogadorLinha>[] = useMemo(() => [
    { id: 'nome', titulo: t(T.jogador), valor: (l) => l.nome, celula: (l) => <><LogoTime src={l.logo} alt={l.time} /><strong>{l.nome}</strong> <small>{l.time}</small></>, texto: true },
    { id: 'rounds', titulo: t(T.rounds), valor: (l) => l.dados.rounds, celula: (l) => n(l.dados.rounds) },
    { id: 'kills', titulo: t(T.kills), valor: (l) => l.dados.kills, celula: (l) => n(l.dados.kills) },
    { id: 'deaths', titulo: t(T.deaths), valor: (l) => l.dados.deaths, celula: (l) => n(l.dados.deaths) },
    { id: 'kpr', titulo: t(T.kpr), valor: (l) => l.dados.kpr ?? -1, celula: (l) => n(l.dados.kpr) },
    { id: 'kost', titulo: t(T.kost), valor: (l) => l.dados.kost_pct ?? -1, celula: (l) => pct(l.dados.kost_pct) },
    { id: 'hs', titulo: t(T.hs), valor: (l) => l.dados.hs_pct ?? -1, celula: (l) => pct(l.dados.hs_pct) },
    { id: 'plants', titulo: t(T.plants), valor: (l) => l.dados.plants, celula: (l) => n(l.dados.plants) },
    { id: 'clutches', titulo: t(T.clutches), valor: (l) => l.dados.clutches, celula: (l) => n(l.dados.clutches) },
  ], [t]);

  if (linhas.length === 0) return <p className="nota st-nota">{t(T.nenhumNoFiltro)}</p>;
  return (
    <>
      <Tabela colunas={colunas} linhas={linhas.slice(0, mostrar)} chave={(l) => l.chave} rotulo={t(T.abaJogadores)} inicial={{ id: 'rounds', sentido: 'descending' }} classe="mapas" />
      {linhas.length > mostrar && <button type="button" className="botao st-mais" onClick={() => setMostrar((x) => x + POR_VEZ)}>{t(T.mostrarMais)}</button>}
    </>
  );
}

function AbaOperadores({ dados, mapa, evento, operador, lado, mostrar, setMostrar }: AbaProps & { operador: string; lado: string }) {
  const t = useT();
  const linhas = useMemo(() => {
    const out: OpLinha[] = [];
    const entries = operador !== TODOS ? (operador in dados.operadores ? [[operador, dados.operadores[operador]!]] as [string, OpData][] : []) : Object.entries(dados.operadores);
    for (const [nome, od] of entries) {
      let totalPicks = 0, totalWins = 0, totalBans = 0;
      const pickMapas = mapa !== TODOS ? (mapa in od.picks ? { [mapa]: od.picks[mapa]! } : {}) : od.picks;
      for (const [, evts] of Object.entries(pickMapas)) {
        const filtrados = evento !== TODOS ? (evento in evts ? { [evento]: evts[evento]! } : {}) : evts;
        for (const [, v] of Object.entries(filtrados)) {
          const sides = lado !== TODOS ? [lado] : ['Attack', 'Defense'];
          for (const side of sides) {
            const s = v[side as 'Attack' | 'Defense'];
            if (s) { totalPicks += s.picks; totalWins += s.wins; }
          }
        }
      }
      const banMapas = mapa !== TODOS ? (mapa in od.bans ? { [mapa]: od.bans[mapa]! } : {}) : od.bans;
      for (const [, evts] of Object.entries(banMapas)) {
        const filtrados = evento !== TODOS ? (evento in evts ? { [evento]: evts[evento]! } : {}) : evts;
        for (const [, v] of Object.entries(filtrados)) {
          if (lado !== TODOS && v.lado && !v.lado.startsWith(lado)) continue;
          totalBans += v.total ?? 0;
        }
      }
      if (totalPicks === 0 && totalBans === 0) continue;
      out.push({
        nome,
        picks: totalPicks,
        bans: totalBans,
        pickWins: totalWins,
        presenca: totalPicks + totalBans,
        pickWr: totalPicks > 0 ? Math.round((totalWins / totalPicks) * 1000) / 10 : null,
      });
    }
    return out;
  }, [dados, mapa, evento, operador, lado]);

  const colunas: Coluna<OpLinha>[] = useMemo(() => [
    { id: 'nome', titulo: t(T.nomeDoOperador), valor: (l) => l.nome, celula: (l) => <><LogoOp nome={l.nome} />{l.nome}</>, texto: true },
    { id: 'picks', titulo: t(T.picks), valor: (l) => l.picks, celula: (l) => n(l.picks) },
    { id: 'bans', titulo: t(T.bans), valor: (l) => l.bans, celula: (l) => n(l.bans) },
    { id: 'presenca', titulo: t(T.presenca), valor: (l) => l.presenca, celula: (l) => n(l.presenca) },
    { id: 'wr', titulo: t(T.pickWinrate), valor: (l) => l.pickWr ?? -1, celula: (l) => pct(l.pickWr) },
  ], [t]);

  if (linhas.length === 0) return <p className="nota st-nota">{t(T.nenhumNoFiltro)}</p>;
  return (
    <>
      <Tabela colunas={colunas} linhas={linhas.slice(0, mostrar)} chave={(l) => l.nome} rotulo={t(T.abaOperadores)} inicial={{ id: 'presenca', sentido: 'descending' }} classe="mapas" />
      {linhas.length > mostrar && <button type="button" className="botao st-mais" onClick={() => setMostrar((x) => x + POR_VEZ)}>{t(T.mostrarMais)}</button>}
    </>
  );
}
