/** As strats de todos os mapas num lugar só: a melhor, a pior e a mais feita, e a lista para achar qualquer uma. */
import { useMemo } from 'react';
import { adversariosDoPeriodo, bombCurto, formatarDia } from '../../../../shared/painel/src/index.ts';
import { Trilho } from '../../componentes/Barras';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { classes } from '../../componentes/classes';
import { type FiltroExtra, Filtros } from '../../componentes/Filtros';
import { IconeBusca, IconeChevron, IconeFechar } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { MINIMO_PARA_A_COR } from '../../componentes/Operadores';
import { Par } from '../../componentes/Par';
import { Seg } from '../../componentes/Seg';
import { escreverOrdem, lerOrdem } from '../../componentes/ordem';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { paraAsContas } from '../../nucleo/filtros';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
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
import { Destaques } from './Destaques';
import { DetalheDaStrat } from './Detalhe';

const MINIMOS = ['3', '5', '10'];
const MAIS_FEITAS = { id: 'vezes', sentido: 'descending' } as const;

export function Strats({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { lingua } = useLingua();
  const { filtros } = useFiltrosComuns();
  const [ladoPedido, mudarLado] = useFiltroDaPagina('lado');
  const [minimoPedido, mudarMinimo] = useFiltroDaPagina('min');
  // a strat aberta, a busca e a ordem ficam no endereço: dá para mandar o link, e o "voltar" de um round cai no mesmo lugar
  const [pedida, abrir] = useFiltroDaPagina('ver');
  const { bomb, extra: extraDoBomb } = useFiltroDeBomb(dados);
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
    extraDoBomb,
    {
      id: 'min',
      rotulo: t(T.vezesFiltro),
      valor: minimo,
      opcoes: [{ valor: '', nome: t(T.qualquerVez) }, ...MINIMOS.map((n) => ({ valor: n, nome: t(T.peloMenos, { n }) }))],
      aoMudar: mudarMinimo,
    },
  ];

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
            <Miniatura mapa={s.mapa} />
            <span>
              <b>{s.strat}</b>
              <small>
                <span className={`lado-tag ${s.lado}`}>{t(s.lado === 'atk' ? I.atq : I.def)}</span> {s.mapa}, {bombCurto(s.bomb) || t(T.semBomb)}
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
    { id: 'mapa', titulo: t(T.mapa), valor: (s) => s.mapa, celula: (s) => s.mapa, classe: 'c-txt so-pc', texto: true },
    { id: 'bomb', titulo: t(T.bomb), valor: (s) => bombCurto(s.bomb), celula: (s) => bombCurto(s.bomb) || t(T.semBomb), classe: 'c-txt so-pc', texto: true },
    { id: 'lado', titulo: t(T.lado), valor: (s) => s.lado, celula: (s) => <LadoTag lado={s.lado} />, classe: 'c-txt so-pc', texto: true },
    { id: 'vezes', titulo: t(T.vezes), valor: (s) => s.vezes, celula: (s) => s.vezes, classe: 'c-vezes' },
    { id: 'vd', titulo: t(T.ganhosEPerdidos), valor: (s) => s.w - s.l, celula: (s) => <Par ganhos={s.w} perdidos={s.l} />, classe: 'so-pc' },
    {
      id: 'winrate',
      titulo: t(T.winrate),
      valor: (s) => s.winPct,
      celula: (s) => {
        const cor = s.vezes >= MINIMO_PARA_A_COR ? (s.winPct >= 0.5 ? 'bom' : 'ruim') : undefined;
        return (
          <span className="celula-barra">
            <Trilho valor={s.winPct} cor={cor} />
            <b className={classes(cor)}>{porCento(s.winPct, 0, lingua)}</b>
          </span>
        );
      },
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
        lado={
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
        }
      />
      <EnvioParado conferidaEm={conferidaEm} />
      <div className="barra-f">
        <Filtros adversarios={adversarios} extras={extras} />
      </div>
      {strats.length === 0 ? (
        <SemNada titulo={t(T.nada)} />
      ) : (
        <>
          {ve('strats.destaques') && <Destaques strats={strats} aoAbrir={ve('strats.lista') && abre ? mostrar : undefined} />}
          {ve('strats.lista') && (
            <section className="cartao lista-de-strats">
              <div className="strats-topo">
                <div className="vod-busca entrada">
                  <IconeBusca />
                  <input
                    type="search"
                    maxLength={80}
                    autoComplete="off"
                    value={texto}
                    placeholder={t(T.buscar)}
                    aria-label={t(T.buscar)}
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
