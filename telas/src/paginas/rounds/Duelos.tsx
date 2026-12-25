/** Cada kill e cada morte nossa, com o vídeo no momento. */
import { useMemo } from 'react';
import { kd } from '../../../../shared/painel/src/valores.ts';
import { Botao } from '../../componentes/Botao';
import type { FiltroExtra } from '../../componentes/Filtros';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useEndereco } from '../../nucleo/rota';
import { useFiltroDaPagina, useFiltrosComuns } from '../../nucleo/useFiltros';
import { useVisao } from '../../nucleo/visao';
import { rounds as T } from '../../textos/rounds';
import { EnvioParado, Rodape } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { BarraDeFiltros, LinkDaTabela, SemNada, TopoDeRounds, useFiltrosDeRounds } from './Comum';
import { duelosDosFiltros, enderecoDoRound, faixaDosDuelos, type FaixaDeDuelos, situacaoDaTela, temOperadores, tipoDaTela } from './contas';
import { CabecalhoDosDuelos, LinhaDeDuelo, SEM } from './Linhas';
import { useLinhasDaLista } from './memoria';

/** Os filtros à vista no computador (os do desenho); o resto fica em "mais filtros". */
const PRINCIPAIS = ['sd', 'j', 'tipo', 'lado', 'pri'];

export function Duelos({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { busca } = useEndereco();
  const { filtros } = useFiltrosComuns();
  const { valores, extras, scrim } = useFiltrosDeRounds(dados, 'duelos');
  const { mapa, lado, res, bomb, strat } = valores;
  const [jogador, mudarJogador] = useFiltroDaPagina('j');
  const [tipoPedido, mudarTipo] = useFiltroDaPagina('tipo');
  const [situacaoPedida, mudarSituacao] = useFiltroDaPagina('sit');
  const [primeiros, mudarPrimeiros] = useFiltroDaPagina('pri');
  const [operador, mudarOperador] = useFiltroDaPagina('op');
  const { ve } = useVisao();
  // o tipo só escolhe o que a lista mostra: sem ela, o filtro não teria o que fazer
  const veLista = ve('duelos.lista');
  const tipo = veLista ? tipoDaTela(tipoPedido) : '';
  const situacao = situacaoDaTela(situacaoPedida);
  const comOperador = useMemo(() => temOperadores(dados), [dados]);
  const operadores = useMemo(
    () => (comOperador ? [...new Set(dados.rounds.flatMap((r) => r.operadores.map((o) => o.toLowerCase())).filter((o) => o && o !== '?'))].sort() : []),
    [dados, comOperador],
  );

  const semTipo = useMemo(() => {
    const todos = duelosDosFiltros(dados, filtros, { mapa, lado, res, bomb, strat, jogador, situacao, primeiros: primeiros === '1', operador: comOperador ? operador : '' });
    return scrim ? todos.filter((d) => scrim.rounds.has(d.round)) : todos;
  }, [dados, filtros, mapa, lado, res, bomb, strat, jogador, situacao, primeiros, operador, comOperador, scrim]);
  const lista = useMemo(() => (tipo ? semTipo.filter((d) => d.tipo === tipo) : semTipo), [semTipo, tipo]);
  const indices = useMemo(() => [...new Set(lista.map((d) => d.round))], [lista]);
  const { linhas, mais, abrir } = useLinhasDaLista();

  // a ordem do desenho: jogador e tipo antes de mapa, lado...
  const escolha = (id: string, rotulo: string, valor: string, todos: string, opcoes: [string, string][], aoMudar: (v: string) => void): FiltroExtra => ({
    id,
    rotulo,
    valor,
    opcoes: [{ valor: '', nome: todos }, ...opcoes.map(([v, nome]) => ({ valor: v, nome }))],
    aoMudar,
  });
  const extrasDosDuelos: FiltroExtra[] = [
    escolha('j', t(T.jogador), jogador, t(T.todosOsJogadores), dados.jogadores.map((j) => [j.nome, j.nome]), mudarJogador),
    ...(veLista ? [escolha('tipo', t(T.tipo), tipo, t(T.killsEMortes), [['kill', t(T.soKills)], ['morte', t(T.soMortes)]], mudarTipo)] : []),
    ...extras,
    escolha('sit', t(T.situacao), situacao, t(T.qualquerSituacao), [['vantagem', t(T.vantagem)], ['igual', t(T.igual)], ['desvantagem', t(T.desvantagem)]], mudarSituacao),
    escolha('pri', t(T.primeiroDuelo), primeiros === '1' ? '1' : '', t(T.qualquerDuelo), [['1', t(T.soPrimeiros)]], mudarPrimeiros),
    ...(comOperador ? [escolha('op', t(T.operador), operador.toLowerCase(), t(T.todosOsOperadores), operadores.map((o) => [o, o.toUpperCase()]), mudarOperador)] : []),
  ];

  return (
    <>
      <TopoDeRounds dados={dados} ativo="duels" indices={indices} conferidaEm={conferidaEm} />
      <EnvioParado conferidaEm={conferidaEm} />
      <BarraDeFiltros tela={t(T.duelos)} dados={dados} extras={extrasDosDuelos} principais={PRINCIPAIS} />
      {lista.length === 0 ? (
        <SemNada titulo={t(dados.eventos.length ? T.semDuelos : T.semKillsNosDados)} />
      ) : (
        <>
          {ve('duelos.numeros') && <Faixa faixa={faixaDosDuelos(semTipo)} quem={dados.jogadores.find((j) => j.nome.toLowerCase() === jogador.toLowerCase())?.nome ?? t(T.time)} />}
          {veLista && (
            <section className="cartao lista duelos">
              <CabecalhoDosDuelos />
              <ol>
                {lista.slice(0, linhas).map((d) => (
                  <LinhaDeDuelo key={d.evento} dados={dados} d={d} para={enderecoDoRound(busca, dados.rounds[d.round]!, 'duels')} aoAbrir={abrir} />
                ))}
              </ol>
              <div className="pe-lista">
                <span className="pe-notas">
                  <span>{t(T.mostrando, { a: Math.min(linhas, lista.length), b: lista.length })}</span>
                  <span>{t(T.deRoundsComKills, { n: indices.length })}</span>
                </span>
                {lista.length > linhas && <Botao onClick={mais}>{t(T.mostrarMais)}</Botao>}
              </div>
            </section>
          )}
          <LinkDaTabela />
        </>
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} />
    </>
  );
}

function Faixa({ faixa, quem }: { faixa: FaixaDeDuelos; quem: string }) {
  const t = useT();
  const { lingua } = useLingua();
  const total = faixa.situacao.vantagem + faixa.situacao.igual + faixa.situacao.desvantagem;
  const partes = [
    ['v', T.vantagem, faixa.situacao.vantagem],
    ['e', T.igual, faixa.situacao.igual],
    ['d', T.desvantagem, faixa.situacao.desvantagem],
  ] as const;
  const numeros = [
    [T.kills, faixa.kills],
    [T.mortes, faixa.mortes],
    [T.primeirasKills, faixa.primeirasKills],
    [T.primeirasMortes, faixa.primeirasMortes],
  ] as const;
  return (
    <section className="principal banda banda-d">
      <div className="bd-num">
        <h2>{t(T.kd)}</h2>
        <b className="num">{faixa.kills + faixa.mortes ? numero(kd(faixa.kills, faixa.mortes), 2, lingua) : SEM}</b>
        <span>{quem}</span>
      </div>
      <div className="bd-sit">
        <h3>{t(T.duelosPorSituacao)}</h3>
        {total === 0 ? (
          <p>{SEM}</p>
        ) : (
          <>
            <span className="sit-barra" aria-hidden="true">
              {partes.map(([classe, , n]) => (
                <i key={classe} className={classe} style={{ flex: n || 0.001 }} />
              ))}
            </span>
            <ul className="sit-leg">
              {partes.map(([classe, nome, n]) => (
                <li key={classe} className={classe}>
                  {t(nome)}
                  <b>{porCento(n / total, 0, lingua)}</b>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <dl className="bd-nums">
        {numeros.map(([nome, n]) => (
          <div key={nome.en}>
            <dt>{t(nome)}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
