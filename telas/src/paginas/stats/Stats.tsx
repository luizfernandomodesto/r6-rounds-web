/** Os stats agregados do cenário (r6tv.online): o ranking dos times, um time por inteiro, os jogadores e os operadores. Não vêm da planilha. */
import { Cabeca } from '../../componentes/Cabeca';
import { Carregando, Erro, Vazio } from '../../componentes/Estados';
import { Seg } from '../../componentes/Seg';
import { formatarDia } from '../../../../shared/painel/src/index.ts';
import type { Quadrado } from '../../../../shared/visao';
import { diaEHoraNaLingua, diaNaLingua } from '../../nucleo/atualizado';
import { STATS_EM_PESSOAS } from '../../nucleo/destinos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link } from '../../nucleo/rota';
import { useNoCelular } from '../../nucleo/useTelaEstreita';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { statsPage as T } from '../../textos/statsPage';
import type { Texto } from '../../textos/tipos';
import { AvisoDaColeta } from './AvisoDaColeta';
import { diasDe } from './eventos';
import { Equipe } from './Equipe';
import { Equipes } from './Equipes';
import { FiltrosDosStats, type QualFiltro } from './FiltrosDosStats';
import { Jogadores } from './Jogadores';
import { Operadores } from './Operadores';
import { Ranking } from './Ranking';
import { useEscolhas } from './useEscolhas';
import { useStats } from './useStats';

const QUADRADOS = ['stats.times', 'stats.bombsites', 'stats.jogadores', 'stats.operadores'] as const satisfies readonly Quadrado[];

/** Cada aba, com os quadrados que ela mostra (basta a conta ver um) e os filtros que mudam alguma coisa nela. */
const ABAS = {
  ranking: { nome: T.abaRanking, ve: ['stats.times', 'stats.bombsites'], filtros: ['mapa', 'eventos', 'periodo', 'lado', 'bomb'] },
  times: { nome: T.abaTimes, ve: ['stats.times'], filtros: ['mapa', 'eventos', 'periodo', 'time'] },
  jogadores: { nome: T.abaJogadores, ve: ['stats.jogadores'], filtros: ['mapa', 'eventos', 'periodo', 'time'] },
  operadores: { nome: T.abaOperadores, ve: ['stats.operadores'], filtros: ['mapa', 'eventos', 'periodo', 'time'] },
} as const satisfies Record<string, { nome: Texto; ve: readonly Quadrado[]; filtros: readonly QualFiltro[] }>;
type Aba = keyof typeof ABAS;

export function Stats() {
  const t = useT();
  const { lingua } = useLingua();
  const { ve } = useVisao();
  const noCelular = useNoCelular();
  const { naTela, erro, recarregar } = useStats(QUADRADOS.filter(ve).join());
  const stats = naTela?.stats;
  const escolhas = useEscolhas(stats);

  if (!naTela || !stats) {
    return (
      <>
        <Cabeca titulo={t(T.titulo)} />
        {erro?.codigo === 'sem_dados' ? <Vazio titulo={t(T.semStats)} /> : erro ? <Erro erro={erro} aoTentar={recarregar} /> : <Carregando />}
      </>
    );
  }

  const abas = (Object.keys(ABAS) as Aba[]).filter((a) => ABAS[a].ve.some(ve));
  // a aba pode ter sido escondida com a tela aberta
  const aba = abas.find((a) => a === escolhas.aba) ?? abas[0];
  if (!aba) return <Cabeca titulo={t(T.titulo)} />;
  // a ordem é da lista de cada aba
  const troca = abas.length > 1 && <Seg rotulo={t(T.titulo)} opcoes={abas.map((a) => ({ valor: a, nome: t(ABAS[a].nome) }))} valor={aba} aoMudar={(a) => escolhas.mudar({ aba: a === abas[0] ? '' : a, ordem: '' })} />;
  const visao = troca && <div className="cabeca-acoes st-troca">{troca}</div>;
  // o bomb é dos quadros dos bombs: sem eles, não há o que escolher
  const filtros = ABAS[aba].filtros.filter((f) => f !== 'bomb' || ve('stats.bombsites'));

  // do primeiro ao último dia dos eventos que contam
  const dias = diasDe(escolhas.contam);
  // evento novo na fonte, que ainda não está em eventos.ts
  const semDia = escolhas.eventos.filter((e) => !e.dias).map((e) => e.inteiro);
  const escrever = (dia: number) => diaNaLingua(formatarDia(dia), lingua);

  return (
    <>
      <Cabeca titulo={t(T.titulo)} sub={<>{dias.length > 0 && `${t(I.periodo, { inicio: escrever(dias[0]!), fim: escrever(dias[1]!) })} `}<span className="atual">{t(T.coletado, diaEHoraNaLingua(naTela.conferidaEm, lingua))}</span></>}>
        {!noCelular && visao}
        <FiltrosDosStats stats={stats} escolhas={escolhas} quais={filtros} tela={t(ABAS[aba].nome)} noCelular={noCelular} antesDoLado={noCelular && visao} timeEhTela={aba === 'times'} />
      </Cabeca>
      {(escolhas.periodo.inicio || escolhas.periodo.fim) && <p className="nota st-nota">{t(T.datasPorEvento)}{semDia.length > 0 && ` ${t(T.semData, { lista: semDia.join(', ') })}`}</p>}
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
      {aba === 'ranking' && <Ranking stats={stats} escolhas={escolhas} />}
      {aba === 'times' && (escolhas.time ? <Equipe key={escolhas.time} stats={stats} escolhas={escolhas} /> : <Equipes stats={stats} escolhas={escolhas} />)}
      {aba === 'jogadores' && <Jogadores stats={stats} escolhas={escolhas} />}
      {aba === 'operadores' && <Operadores stats={stats} escolhas={escolhas} />}
    </>
  );
}
