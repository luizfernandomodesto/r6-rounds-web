/**
 * As strats, com a mesma faixa de mapas de Maps. "Overview" (todos os mapas, ou os marcados no filtro) mostra as melhores e as piores e,
 * embaixo, a lista para achar qualquer uma; num mapa, a lista dele.
 */
import { useMemo } from 'react';
import { adversariosDoPeriodo, bombCurto, formatarDia } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Escolha } from '../../componentes/Campo';
import { FaixaDeMapas } from '../../componentes/FaixaDeMapas';
import { type FiltroExtra, Filtros } from '../../componentes/Filtros';
import { IconeBusca, IconeChevron, IconeFechar } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { Par } from '../../componentes/Par';
import { Seg } from '../../componentes/Seg';
import { escreverOrdem, lerOrdem } from '../../componentes/ordem';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { WinrateDaStrat } from '../../componentes/WinrateDaStrat';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom, paraAsContas } from '../../nucleo/filtros';
import { numero } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useEndereco } from '../../nucleo/rota';
import { useFiltroDaPagina, useFiltrosComuns, useTextoDaPagina } from '../../nucleo/useFiltros';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { strats as T } from '../../textos/strats';
import { EnvioParado, Rodape, Selo } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { SemNada, useFiltroDeBomb } from '../rounds/Comum';
import { useLinhasDaLista } from '../rounds/memoria';
import { ladoDaTela } from '../rounds/contas';
import { LadoTag } from '../rounds/Linhas';
import { buscarStrats, contasDasStrats, diasDasStrats, type Strat } from './contas';
import { DetalheDaStrat } from './Detalhe';
import { Extremos } from './Extremos';

const MINIMOS = ['3', '5', '10'];
const MAIS_FEITAS = { id: 'vezes', sentido: 'descending' } as const;

export function Strats({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const { filtros } = useFiltrosComuns();
  const [ladoPedido, mudarLado] = useFiltroDaPagina('lado');
  const [minimoPedido, mudarMinimo] = useFiltroDaPagina('min');
  // a strat aberta, a busca e a ordem ficam no endereço: dá para mandar o link, e o "voltar" de um round cai no mesmo lugar
  const [pedida, abrir] = useFiltroDaPagina('ver');
  // um mapa só = a aba dele; nenhum ou vários = "Overview"
  const { bomb, mapa, extra: extraDoBomb } = useFiltroDeBomb(dados);
  const [texto, setTexto] = useTextoDaPagina('q');
  const [ordemPedida, mudarOrdem] = useFiltroDaPagina('ord');
  const { linhas, mais, abrir: abrirRound } = useLinhasDaLista('ver');

  const { ve } = useVisao();
  // uma strat só abre se há o que ver dentro dela
  const abre = ve('strats.jogadores') || ve('strats.rounds');
  const aberta = abre ? pedida : '';

  const lado = ladoDaTela(ladoPedido);
  const minimo = MINIMOS.includes(minimoPedido) ? minimoPedido : '';
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);
  const contas = useMemo(() => contasDasStrats(dados, filtro, lado, bomb), [dados, filtro, lado, bomb]);
  const dias = useMemo(() => diasDasStrats(dados, filtro, lado, bomb), [dados, filtro, lado, bomb]);
  const strats = useMemo(() => contas.strats.filter((s) => s.vezes >= Number(minimo || 0)), [contas, minimo]);
  const achadas = useMemo(() => buscarStrats(strats, texto), [strats, texto]);

  const extras: FiltroExtra[] = [
    // sem um mapa, a lista de bombs teria os de todos eles
    ...(mapa || bomb ? [extraDoBomb] : []),
    {
      id: 'min',
      rotulo: t(T.vezesFiltro),
      valor: minimo,
      opcoes: [{ valor: '', nome: t(T.qualquerVez) }, ...MINIMOS.map((n) => ({ valor: n, nome: t(T.peloMenos, { n }) }))],
      aoMudar: mudarMinimo,
    },
  ];

  // o lado e as vezes acompanham a pessoa de um mapa para o outro
  const daqui = { lado, min: minimo };
  // num mapa, a lista já tem todas; sem ela na tela, as melhores e as piores dele
  const extremos = ve('strats.destaques') && (!mapa || !ve('strats.lista'));

  // abrir uma strat fecha a outra: a linha tocada fica onde estava na tela (o Safari não segura sozinho)
  const tocar = (botao: HTMLElement, s: Strat) => {
    const antes = botao.getBoundingClientRect().top;
    abrir(aberta === s.chave ? '' : s.chave);
    window.requestAnimationFrame(() => window.scrollBy(0, botao.getBoundingClientRect().top - antes));
  };

  const mostrar = (s: Strat) => {
    setTexto('');
    abrir(s.chave);
    // depois que a linha abrir, a tela vai até ela
    window.setTimeout(() => {
      const linha = document.getElementById('strat-aberta');
      linha?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      linha?.focus({ preventScroll: true });
    }, 60);
  };

  const colunas: Coluna<Strat>[] = [
    {
      id: 'strat',
      titulo: t(T.strat),
      valor: (s) => s.strat,
      celula: (s) => {
        const id = aberta === s.chave ? 'strat-aberta' : undefined;
        const nome = (
          <>
            {!mapa && <Miniatura mapa={s.mapa} />}
            <span>
              <b>{s.strat}</b>
              <small>
                <span className={`lado-tag ${s.lado}`}>{t(s.lado === 'atk' ? I.atq : I.def)}</span> {!mapa && `${s.mapa}, `}
                {bombCurto(s.bomb) || t(T.semBomb)}
              </small>
            </span>
          </>
        );
        return abre ? (
          <button type="button" className="strat-bt" id={id} aria-expanded={aberta === s.chave} onClick={(e) => tocar(e.currentTarget, s)}>
            {nome}
            <IconeChevron />
          </button>
        ) : (
          <span className="strat-bt linha-item" id={id} tabIndex={-1}>
            {nome}
          </span>
        );
      },
    },
    ...(mapa ? [] : [{ id: 'mapa', titulo: t(T.mapa), valor: (s: Strat) => s.mapa, celula: (s: Strat) => s.mapa, classe: 'c-txt so-pc', texto: true }]),
    { id: 'bomb', titulo: t(T.bomb), valor: (s) => bombCurto(s.bomb), celula: (s) => bombCurto(s.bomb) || t(T.semBomb), classe: 'c-txt so-pc', texto: true },
    { id: 'lado', titulo: t(T.lado), valor: (s) => s.lado, celula: (s) => <LadoTag lado={s.lado} />, classe: 'c-txt so-pc', texto: true },
    { id: 'vezes', titulo: t(T.vezes), valor: (s) => s.vezes, celula: (s) => s.vezes, classe: 'c-vezes' },
    { id: 'vd', titulo: t(T.ganhosEPerdidos), valor: (s) => s.w - s.l, celula: (s) => <Par ganhos={s.w} perdidos={s.l} />, classe: 'so-pc' },
    {
      id: 'winrate',
      titulo: t(T.winrate),
      // sem nenhum resultado, depois de todas
      valor: (s) => (s.w + s.l === 0 ? -1 : s.winPctDecididos),
      celula: (s) => <WinrateDaStrat s={s} />,
      classe: 'p',
    },
    // o K/D sai das kills de cada jogador: some junto com os números deles
    ...(ve('strats.jogadores')
      ? [{ id: 'kd', titulo: t(T.kd), valor: (s: Strat) => s.geral.kd, celula: (s: Strat) => (s.geral.kills + s.geral.mortes === 0 ? '-' : numero(s.geral.kd, 2, lingua)), classe: 'so-larga-strats' }]
      : []),
    { id: 'duelos', titulo: t(T.duelos), valor: (s) => s.geral.opk - s.geral.opd, celula: (s) => <Par ganhos={s.geral.opk} perdidos={s.geral.opd} />, classe: 'so-larga-strats' },
  ];

  return (
    <>
      <Cabeca
        titulo={t(T.titulo)}
        sub={
          <>
            {dias && t(I.periodo, { inicio: formatarDia(dias.inicio), fim: formatarDia(dias.fim) })} <Selo conferidaEm={conferidaEm} />
          </>
        }
        lado={<Filtros adversarios={adversarios} extras={extras} extrasNaPagina />}
      />
      <EnvioParado conferidaEm={conferidaEm} />
      <FaixaDeMapas mapa={mapa || null} todos={enderecoCom(CAMINHOS.strats, busca, daqui)} doMapa={(m) => enderecoCom(CAMINHOS.strats, busca, { ...daqui, mapa: m })} />
      <div className="strats-f">
        <Seg
          classe="lado-seg"
          rotulo={t(T.lado)}
          valor={lado}
          aoMudar={mudarLado}
          opcoes={[
            { valor: '', nome: t(T.osDoisLados) },
            { valor: 'atk', nome: t(I.ataque) },
            { valor: 'def', nome: t(I.defesa) },
          ]}
        />
        {extras.map((e) => (
          <Escolha key={e.id} rotulo={e.rotulo} valor={e.valor} opcoes={e.opcoes} aoMudar={e.aoMudar} />
        ))}
      </div>
      {strats.length === 0 ? (
        <SemNada titulo={t(T.nada)} />
      ) : (
        <>
          {extremos && <Extremos strats={strats} minimo={Number(minimo || 0)} aoAbrir={ve('strats.lista') && abre ? mostrar : undefined} />}
          {ve('strats.lista') && (
            <section className="cartao lista-de-strats">
              <div className="strats-topo">
                <h2>{mapa || t(T.todas)}</h2>
                <div className="vod-busca entrada">
                  <IconeBusca />
                  <input
                    type="search"
                    maxLength={80}
                    autoComplete="off"
                    value={texto}
                    placeholder={t(mapa ? T.buscarNoMapa : T.buscar)}
                    aria-label={t(mapa ? T.buscarNoMapa : T.buscar)}
                    onChange={(e) => setTexto(e.target.value)}
                  />
                  {texto !== '' && (
                    <button type="button" aria-label={t(T.limparBusca)} onClick={() => setTexto('')}>
                      <IconeFechar />
                    </button>
                  )}
                </div>
                <span className="nota" role="status">
                  {achadas.length === 1 ? t(T.umaStrat) : t(T.nStrats, { n: achadas.length })}
                </span>
              </div>
              {achadas.length === 0 ? (
                <p className="sem-grafico">{t(T.nada)}</p>
              ) : (
                <Tabela
                  rotulo={t(T.titulo)}
                  classe="mapas tab-strats"
                  linhas={achadas}
                  chave={(s) => s.chave}
                  inicial={MAIS_FEITAS}
                  ordem={lerOrdem(ordemPedida, colunas.map((c) => c.id), MAIS_FEITAS)}
                  aoOrdenar={(o) => mudarOrdem(escreverOrdem(o) === escreverOrdem(MAIS_FEITAS) ? '' : escreverOrdem(o))}
                  colunas={colunas}
                  ate={linhas}
                  // a strat aberta aparece sempre: se está mais para baixo na lista, vem para o alto
                  fixa={aberta}
                  detalhe={(s) => (s.chave === aberta ? <DetalheDaStrat dados={dados} filtro={filtro} strat={s} abrir={abrirRound} /> : null)}
                />
              )}
              {achadas.length > linhas && (
                <div className="pe-lista">
                  <span>{t(T.mostrando, { a: linhas, b: achadas.length })}</span>
                  <Botao onClick={mais}>{t(T.mostrarMais)}</Botao>
                </div>
              )}
            </section>
          )}
        </>
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={contas.semNome > 0 ? [t(T.semNome, { n: contas.semNome })] : []} />
    </>
  );
}
