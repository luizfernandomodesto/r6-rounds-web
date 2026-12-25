/**
 * As strats, com a mesma faixa de mapas de Maps. "Overview" (todos os mapas, ou os marcados no filtro) mostra as melhores e as piores e,
 * embaixo, a lista para achar qualquer uma; num mapa, a lista dele. Ataque e defesa nunca se misturam: cada um tem os seus quadros.
 * Cada strat abre onde está, nas melhores e nas piores como na lista; uma por vez.
 */
import { useMemo } from 'react';
import { adversariosDoPeriodo, type Lado } from '../../../../shared/painel/src/index.ts';
import { Cabeca } from '../../componentes/Cabeca';
import { classes } from '../../componentes/classes';
import { Escolha } from '../../componentes/Campo';
import { FaixaDeMapas } from '../../componentes/FaixaDeMapas';
import { type FiltroExtra, Filtros } from '../../componentes/Filtros';
import { IconeBusca, IconeFechar } from '../../componentes/Icones';
import { Seg } from '../../componentes/Seg';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom, paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { useEndereco } from '../../nucleo/rota';
import { useFiltroDaPagina, useFiltrosComuns, useTextoDaPagina } from '../../nucleo/useFiltros';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { strats as T } from '../../textos/strats';
import { EnvioParado, PeriodoEAtualizado, Rodape } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { SemNada, useFiltroDeBomb } from '../rounds/Comum';
import { useLinhasDaLista } from '../rounds/memoria';
import { ladoDaTela } from '../rounds/contas';
import { buscarStrats, contasDasStrats, diasDasStrats, doLado, type Strat } from './contas';
import { Extremos } from './Extremos';
import { ListaDoLado } from './ListaDoLado';

const MINIMOS = ['3', '5', '10'];

/** No endereço, antes da strat aberta nas melhores ou nas piores: ela também está na lista, e só abre onde foi tocada. */
const EM_CIMA = 'top:';

export function Strats({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { busca } = useEndereco();
  const { filtros } = useFiltrosComuns();
  const [ladoPedido, mudarLado] = useFiltroDaPagina('lado');
  const [minimoPedido, mudarMinimo] = useFiltroDaPagina('min');
  // a strat aberta, a busca e a ordem ficam no endereço: dá para mandar o link, e o "voltar" de um round cai no mesmo lugar
  const [pedida, abrir] = useFiltroDaPagina('ver');
  // um mapa só = a aba dele; nenhum ou vários = "Overview"
  const { bomb, mapa, extra: extraDoBomb } = useFiltroDeBomb(dados);
  const [texto, setTexto] = useTextoDaPagina('q');
  const { de, maisDe, abrir: abrirRound } = useLinhasDaLista('ver');

  const { ve } = useVisao();
  // uma strat só abre se há o que ver dentro dela
  const abre = ve('strats.jogadores') || ve('strats.rounds') || (ve('strats.irParaRounds') && ve('rounds.lista'));

  const lado = ladoDaTela(ladoPedido);
  // ataque e defesa nunca no mesmo quadro: com os dois na tela, um de cada, o ataque primeiro
  const lados: readonly Lado[] = lado ? [lado] : ['atk', 'def'];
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
  const pedidaEmCima = pedida.startsWith(EM_CIMA);
  const chaveAberta = abre ? pedida.slice(pedidaEmCima ? EM_CIMA.length : 0) : '';
  const abreEmCima = extremos && (pedidaEmCima || !ve('strats.lista'));
  const abertaNaLista = abreEmCima ? '' : chaveAberta;
  const abertaEmCima = abreEmCima ? chaveAberta : '';

  // abrir uma strat fecha a outra: a linha tocada fica onde estava na tela (o Safari não segura sozinho)
  const tocar = (aberta: string, onde: string) => (botao: HTMLElement, s: Strat) => {
    const antes = botao.getBoundingClientRect().top;
    abrir(aberta === s.chave ? '' : onde + s.chave);
    window.requestAnimationFrame(() => window.scrollBy(0, botao.getBoundingClientRect().top - antes));
  };

  return (
    <>
      <Cabeca
        titulo={t(T.titulo)}
        sub={<PeriodoEAtualizado dias={dias ? [dias.inicio, dias.fim] : []} conferidaEm={conferidaEm} />}
        lado={<Filtros tela={t(T.titulo)} escolhas={lado ? [t(lado === 'atk' ? I.ataque : I.defesa)] : []} adversarios={adversarios} extras={extras} extrasNaPagina />}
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
          <Escolha key={e.id} rotulo={e.rotulo} valor={e.valor} opcoes={e.opcoes} aoMudar={e.aoMudar} ligada={e.valor !== ''} />
        ))}
      </div>
      {strats.length === 0 ? (
        <SemNada titulo={t(T.nada)} />
      ) : (
        <>
          {extremos && (
            <Extremos
              dados={dados}
              filtro={filtro}
              strats={strats}
              lados={lados}
              minimo={Number(minimo || 0)}
              aberta={abertaEmCima}
              aoTocar={abre ? tocar(abertaEmCima, EM_CIMA) : undefined}
              abrirRound={abrirRound}
            />
          )}
          {ve('strats.lista') && (
            <div className="lista-de-strats">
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
              </div>
              <div className={classes('g-listas', lados.length > 1 && 'dois')}>
                {lados.map((l) => (
                  <ListaDoLado
                    key={l}
                    dados={dados}
                    filtro={filtro}
                    lado={l}
                    strats={doLado(achadas, l)}
                    mapa={mapa}
                    meia={lados.length > 1}
                    aberta={abertaNaLista}
                    aoTocar={abre ? tocar(abertaNaLista, '') : undefined}
                    linhas={de(l)}
                    mais={() => maisDe(l)}
                    abrirRound={abrirRound}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={contas.semNome > 0 ? [t(T.semNome, { n: contas.semNome })] : []} />
    </>
  );
}
