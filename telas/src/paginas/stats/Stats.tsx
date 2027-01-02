/** Os stats agregados do cenário (r6tv.online): times, bombs, jogadores e operadores, por mapa e evento. Não vêm da planilha. */
import { type ReactNode, useMemo, useState } from 'react';
import type { Stats as Dados } from '../../../../shared/stats.ts';
import { Cabeca } from '../../componentes/Cabeca';
import { Escolha } from '../../componentes/Campo';
import { Carregando, Erro, Vazio } from '../../componentes/Estados';
import { logoDoOperadorPorNome } from '../../componentes/operadores';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { diaEHoraNaLingua } from '../../nucleo/atualizado';
import { STATS_EM_PESSOAS } from '../../nucleo/destinos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link } from '../../nucleo/rota';
import { useVisao } from '../../nucleo/visao';
import { statsPage as T } from '../../textos/statsPage';
import { AvisoDaColeta } from './AvisoDaColeta';
import { type Escolhas, type LinhaDeBomb, type LinhaDeJogador, type LinhaDeOperador, type LinhaDeTime, linhasDosBombs, linhasDosJogadores, linhasDosOperadores, linhasDosTimes, TODOS } from './contas';
import { useStats } from './useStats';

const POR_VEZ = 50;

const ABAS = { times: T.abaTimes, bombsites: T.abaBombsites, jogadores: T.abaJogadores, operadores: T.abaOperadores } as const;
type Aba = keyof typeof ABAS;

const SEM = '—';
const numero = (v: number | null): string => (v === null ? SEM : String(v));
const pct = (v: number | null): string => (v === null ? SEM : `${v}%`);

/** A imagem vem do servidor da fonte: se falhar, some e fica o nome. */
const LogoDaFonte = ({ src }: { src: string }) => (src ? <img className="st-logo" src={src} alt="" width={22} height={22} loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : null);

function LogoDoOperador({ nome }: { nome: string }) {
  const src = logoDoOperadorPorNome(nome);
  return src ? <img className="st-logo" src={src} alt="" width={22} height={22} loading="lazy" decoding="async" /> : null;
}

export function Stats() {
  const t = useT();
  const { lingua } = useLingua();
  const { ve } = useVisao();
  const abas = (Object.keys(ABAS) as Aba[]).filter((a) => ve(`stats.${a}`));
  const { naTela, erro, recarregar } = useStats(abas.join());
  const [pedida, setPedida] = useState<Aba>('times');
  const [escolhas, setEscolhas] = useState<Escolhas>({ mapa: TODOS, evento: TODOS, time: TODOS, operador: TODOS, lado: TODOS });
  const [mostrar, setMostrar] = useState(POR_VEZ);
  const stats = naTela?.stats;

  const opcoes = useMemo(() => {
    if (!stats) return null;
    const lista = (nomes: string[]) => nomes.slice().sort().map((nome) => ({ valor: nome, nome }));
    return { mapas: lista(stats.meta.mapas), eventos: lista(stats.meta.eventos), times: lista(Object.keys(stats.times)), operadores: lista(Object.keys(stats.operadores)) };
  }, [stats]);

  if (!naTela || !stats || !opcoes) {
    return (
      <>
        <Cabeca titulo={t(T.titulo)} />
        {erro?.codigo === 'sem_dados' ? <Vazio titulo={t(T.semStats)} /> : erro ? <Erro erro={erro} aoTentar={recarregar} /> : <Carregando />}
      </>
    );
  }

  // a aba pode ter sido escondida com a tela aberta
  const aba = abas.includes(pedida) ? pedida : abas[0];
  const filtrar = (mudou: Partial<Escolhas>) => {
    setEscolhas((e) => ({ ...e, ...mudou }));
    setMostrar(POR_VEZ);
  };
  const filtro = (campo: keyof Escolhas, rotulo: string, todos: string, lista: { valor: string; nome: string }[]): ReactNode => (
    <Escolha rotulo={rotulo} valor={escolhas[campo]} ligada={escolhas[campo] !== TODOS} opcoes={[{ valor: TODOS, nome: todos }, ...lista]} aoMudar={(v) => filtrar({ [campo]: v })} />
  );
  const daAba: DaAba = { stats, escolhas, mostrar, aoPedirMais: () => setMostrar((n) => n + POR_VEZ) };

  return (
    <>
      <Cabeca titulo={t(T.titulo)} sub={t(T.coletado, diaEHoraNaLingua(naTela.conferidaEm, lingua))}>
        <div className="cabeca-f st-filtros">
          <nav className="st-abas" aria-label={t(T.titulo)}>
            {abas.map((a) => (
              <button key={a} type="button" className={a === aba ? 'ativo' : undefined} aria-current={a === aba ? 'true' : undefined} onClick={() => { setPedida(a); setMostrar(POR_VEZ); }}>
                {t(ABAS[a])}
              </button>
            ))}
          </nav>
          {filtro('mapa', t(T.mapa), t(T.todosOsMapas), opcoes.mapas)}
          {filtro('evento', t(T.evento), t(T.todosOsEventos), opcoes.eventos)}
          {aba === 'operadores' ? filtro('operador', t(T.operador), t(T.todosOsOperadores), opcoes.operadores) : filtro('time', t(T.time), t(T.todosOsTimes), opcoes.times)}
          {/* os números dos jogadores não vêm separados por lado */}
          {aba !== 'jogadores' && filtro('lado', t(T.lado), t(T.todosOsLados), [{ valor: 'Attack', nome: t(T.ataque) }, { valor: 'Defense', nome: t(T.defesa) }])}
        </div>
      </Cabeca>
      {erro && <Erro erro={erro} aoTentar={recarregar} />}
      {naTela.aviso && (
        <AvisoDaColeta
          aviso={naTela.aviso}
          conferidaEm={naTela.conferidaEm}
          acao={
            <Link className="link" para={STATS_EM_PESSOAS}>
              {t(T.abrirPainel)}
            </Link>
          }
        />
      )}
      {aba === 'times' && <AbaTimes {...daAba} />}
      {aba === 'bombsites' && <AbaBombsites {...daAba} />}
      {aba === 'jogadores' && <AbaJogadores {...daAba} />}
      {aba === 'operadores' && <AbaOperadores {...daAba} />}
    </>
  );
}

interface DaAba {
  stats: Dados;
  escolhas: Escolhas;
  mostrar: number;
  aoPedirMais: () => void;
}

/** A tabela ordena todas as linhas e só então corta: as primeiras são mesmo as primeiras da coluna escolhida. */
function Lista<L>({ colunas, linhas, chave, rotulo, ordem, mostrar, aoPedirMais }: { colunas: Coluna<L>[]; linhas: L[]; chave: (l: L) => string; rotulo: string; ordem: string; mostrar: number; aoPedirMais: () => void }) {
  const t = useT();
  if (linhas.length === 0) return <p className="nota st-nota">{t(T.nenhumNoFiltro)}</p>;
  return (
    <>
      <Tabela colunas={colunas} linhas={linhas} ate={mostrar} chave={chave} rotulo={rotulo} inicial={{ id: ordem, sentido: 'descending' }} classe="mapas" />
      {linhas.length > mostrar && (
        <button type="button" className="botao st-mais" onClick={aoPedirMais}>
          {t(T.mostrarMais)}
        </button>
      )}
    </>
  );
}

/** Os winrates à vista: com um lado escolhido, só o dele. */
function useColunasDeLado<L extends { atkWr: number | null; defWr: number | null }>(lado: Escolhas['lado']): Coluna<L>[] {
  const t = useT();
  return [
    ...(lado === 'Defense' ? [] : [{ id: 'atkwr', titulo: t(T.atkWinrate), valor: (l: L) => l.atkWr, celula: (l: L) => pct(l.atkWr) }]),
    ...(lado === 'Attack' ? [] : [{ id: 'defwr', titulo: t(T.defWinrate), valor: (l: L) => l.defWr, celula: (l: L) => pct(l.defWr) }]),
  ];
}

function AbaTimes({ stats, escolhas, ...resto }: DaAba) {
  const t = useT();
  const linhas = useMemo(() => linhasDosTimes(stats, escolhas), [stats, escolhas]);
  const deLado = useColunasDeLado<LinhaDeTime>(escolhas.lado);
  const colunas: Coluna<LinhaDeTime>[] = [
    { id: 'nome', titulo: t(T.nomeDoTime), valor: (l) => l.nome, celula: (l) => <><LogoDaFonte src={l.logo} />{l.nome}</>, texto: true },
    { id: 'maps', titulo: t(T.mapasJogados), valor: (l) => l.mapas, celula: (l) => l.mapas },
    { id: 'rounds', titulo: t(T.rounds), valor: (l) => l.rounds, celula: (l) => l.rounds },
    ...(escolhas.lado === TODOS ? [{ id: 'wr', titulo: t(T.winrate), valor: (l: LinhaDeTime) => l.wr, celula: (l: LinhaDeTime) => pct(l.wr) }] : []),
    ...deLado,
  ];
  return <Lista colunas={colunas} linhas={linhas} chave={(l) => l.nome} rotulo={t(T.abaTimes)} ordem="rounds" {...resto} />;
}

function AbaBombsites({ stats, escolhas, ...resto }: DaAba) {
  const t = useT();
  const linhas = useMemo(() => linhasDosBombs(stats, escolhas), [stats, escolhas]);
  const deLado = useColunasDeLado<LinhaDeBomb>(escolhas.lado);
  const colunas: Coluna<LinhaDeBomb>[] = [
    { id: 'site', titulo: t(T.bombsite), valor: (l) => `${l.mapa} ${l.bomb}`, celula: (l) => <><strong>{l.bomb}</strong> <small>{l.mapa}</small></>, texto: true },
    { id: 'rounds', titulo: t(T.rounds), valor: (l) => l.rounds, celula: (l) => l.rounds },
    ...deLado,
  ];
  return <Lista colunas={colunas} linhas={linhas} chave={(l) => `${l.mapa}:${l.bomb}`} rotulo={t(T.abaBombsites)} ordem="rounds" {...resto} />;
}

function AbaJogadores({ stats, escolhas, ...resto }: DaAba) {
  const t = useT();
  const linhas = useMemo(() => linhasDosJogadores(stats, escolhas), [stats, escolhas]);
  const colunas: Coluna<LinhaDeJogador>[] = [
    { id: 'nome', titulo: t(T.jogador), valor: (l) => l.nome, celula: (l) => <><LogoDaFonte src={l.logo} /><strong>{l.nome}</strong> <small>{l.time}</small></>, texto: true },
    { id: 'rounds', titulo: t(T.rounds), valor: (l) => l.rounds, celula: (l) => l.rounds },
    { id: 'kills', titulo: t(T.kills), valor: (l) => l.kills, celula: (l) => l.kills },
    { id: 'deaths', titulo: t(T.deaths), valor: (l) => l.deaths, celula: (l) => l.deaths },
    { id: 'kpr', titulo: t(T.kpr), valor: (l) => l.kpr, celula: (l) => numero(l.kpr) },
    { id: 'kost', titulo: t(T.kost), valor: (l) => l.kost, celula: (l) => pct(l.kost) },
    { id: 'hs', titulo: t(T.hs), valor: (l) => l.hs, celula: (l) => pct(l.hs) },
    { id: 'plants', titulo: t(T.plants), valor: (l) => l.plants, celula: (l) => l.plants },
    { id: 'clutches', titulo: t(T.clutches), valor: (l) => l.clutches, celula: (l) => l.clutches },
  ];
  return <Lista colunas={colunas} linhas={linhas} chave={(l) => l.chave} rotulo={t(T.abaJogadores)} ordem="rounds" {...resto} />;
}

function AbaOperadores({ stats, escolhas, ...resto }: DaAba) {
  const t = useT();
  const linhas = useMemo(() => linhasDosOperadores(stats, escolhas), [stats, escolhas]);
  const colunas: Coluna<LinhaDeOperador>[] = [
    { id: 'nome', titulo: t(T.nomeDoOperador), valor: (l) => l.nome, celula: (l) => <><LogoDoOperador nome={l.nome} />{l.nome}</>, texto: true },
    { id: 'picks', titulo: t(T.picks), valor: (l) => l.picks, celula: (l) => l.picks },
    { id: 'bans', titulo: t(T.bans), valor: (l) => l.bans, celula: (l) => l.bans },
    { id: 'presenca', titulo: t(T.presenca), valor: (l) => l.presenca, celula: (l) => l.presenca },
    { id: 'wr', titulo: t(T.pickWinrate), valor: (l) => l.wr, celula: (l) => pct(l.wr) },
  ];
  return <Lista colunas={colunas} linhas={linhas} chave={(l) => l.nome} rotulo={t(T.abaOperadores)} ordem="presenca" {...resto} />;
}
