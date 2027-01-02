/**
 * Os filtros da tela Stats, no mesmo lugar e com o mesmo jeito dos das outras telas: no computador uma fila embaixo do título, que
 * acompanha a rolagem; no celular um botão, com uma folha. Cada aba mostra só os que mudam alguma coisa nela.
 */
import { type ReactNode, useId, useRef, useState } from 'react';
import type { Stats } from '../../../../shared/stats.ts';
import { Botao } from '../../componentes/Botao';
import { Escolha } from '../../componentes/Campo';
import { classes } from '../../componentes/classes';
import { Datas } from '../../componentes/Datas';
import { type Dito, Ditos, UmDito } from '../../componentes/Ditos';
import { EscolhaDeVarios, type FiltroDeVarios, ListaDeVarios } from '../../componentes/EscolhaDeVarios';
import { Onde } from '../../componentes/Filtros';
import { IconeChevron, IconeFechar, IconeFiltro } from '../../componentes/Icones';
import { marcadasEm } from '../../componentes/marcadas';
import { Miniatura } from '../../componentes/Miniatura';
import { Seg } from '../../componentes/Seg';
import { mostrarData } from '../../nucleo/datas';
import { useT } from '../../nucleo/lingua';
import { useFaixaPresa } from '../../nucleo/useFaixaPresa';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { statsPage as T } from '../../textos/statsPage';
import { bombsDoMapa } from './contas';
import { EscolhaDeUm, type FiltroDeUm, ListaDeUm } from './EscolhaDeUm';
import { etapasDe, nomeDaEtapa, SO_INTERNACIONAIS } from './eventos';
import { LogoDaFonte } from './Imagens';
import { nomeDoBomb, nomeDoMapa } from './nomes';
import { type Escolhas, SEM_FILTROS } from './useEscolhas';

export type QualFiltro = 'time' | 'mapa' | 'eventos' | 'periodo' | 'lado' | 'bomb';
const DATAS = 'datas';

/** Um filtro em que se abre uma lista. */
type DeLista = { de: 'um'; filtro: FiltroDeUm } | { de: 'varios'; filtro: FiltroDeVarios };

function useControles(stats: Stats, escolhas: Escolhas, quais: readonly QualFiltro[], timeEhTela: boolean) {
  const t = useT();
  const { recorte, periodo, marcados, eventos, lado, time, mudar } = escolhas;
  const [querDatas, setQuerDatas] = useState(false);
  const tem = (q: QualFiltro) => quais.includes(q);

  const doTime = (): FiltroDeUm => ({
    id: 'time', rotulo: t(T.time), valor: time, texto: time || t(T.todosOsTimes), todos: t(T.todosOsTimes),
    ...(time && { imagem: <LogoDaFonte src={stats.times[time]!.logo} nome={time} tamanho="mini" /> }),
    opcoes: Object.entries(stats.times).map(([nome, { logo }]) => ({ valor: nome, nome, imagem: <LogoDaFonte src={logo} nome={nome} tamanho="mini" /> })).sort((a, b) => a.nome.localeCompare(b.nome)),
    busca: { dica: t(T.buscarTime), nenhum: t(T.nenhumTime) },
    aoMudar: (v) => mudar({ time: v }),
  });
  const doMapa = (): FiltroDeUm => ({
    id: 'mapa', rotulo: t(T.mapa), valor: recorte.mapa, texto: recorte.mapa ? nomeDoMapa(recorte.mapa) : t(T.todosOsMapas), todos: t(T.todosOsMapas),
    opcoes: stats.meta.mapas.map((m) => ({ valor: m, nome: nomeDoMapa(m), imagem: <Miniatura mapa={nomeDoMapa(m)} tamanho="mini" /> })).sort((a, b) => a.nome.localeCompare(b.nome)),
    aoMudar: (v) => mudar({ mapa: v }),
  });
  const doBomb = (): FiltroDeUm => ({
    id: 'bomb', rotulo: t(T.bombsite), valor: recorte.bomb, texto: recorte.bomb ? nomeDoBomb(recorte.bomb).nome : t(T.todosOsBombs), todos: t(T.todosOsBombs),
    opcoes: bombsDoMapa(stats, recorte.mapa).map((b) => ({ valor: b, nome: nomeDoBomb(b).nome })),
    aoMudar: (v) => mudar({ bomb: v }),
  });
  const dosEventos = (): FiltroDeVarios => {
    const lista = marcadasEm(marcados);
    const ligas = [...new Set(eventos.map((e) => e.liga))].sort((a, b) => a.localeCompare(b));
    return {
      id: 'eventos', rotulo: t(T.evento), valor: marcados, todos: t(T.todosOsEventos),
      texto: lista.length === 0 ? t(T.todosOsEventos) : lista.length === 1 ? eventos.find((e) => e.slug === lista[0])!.inteiro : t(T.nEventos, { n: lista.length }),
      grupos: ligas.map((liga) => ({ nome: liga || t(T.internacionais), opcoes: eventos.filter((e) => e.liga === liga).map((e) => ({ valor: e.slug, nome: e.nome })) })),
      aoMudar: (v) => mudar({ eventos: v }),
    };
  };

  const comDatas = !periodo.etapa && (querDatas || periodo.inicio !== '' || periodo.fim !== '');
  const comPeriodo = Boolean(periodo.etapa || periodo.inicio || periodo.fim);
  const doPeriodo = {
    valor: periodo.etapa || (comDatas ? DATAS : ''),
    opcoes: [
      { valor: '', nome: t(T.anoInteiro) },
      ...etapasDe(eventos).map((e) => ({ valor: e, nome: nomeDaEtapa(e) })),
      ...(eventos.some((e) => !e.etapa) ? [{ valor: SO_INTERNACIONAIS, nome: t(T.internacionais) }] : []),
      { valor: DATAS, nome: t(T.datas) },
    ],
    aoMudar: (v: string) => {
      setQuerDatas(v === DATAS);
      mudar(v === DATAS ? { etapa: '' } : { etapa: v, inicio: '', fim: '' });
    },
  };

  const listas: DeLista[] = [
    ...(tem('mapa') ? [{ de: 'um' as const, filtro: doMapa() }] : []),
    ...(tem('eventos') ? [{ de: 'varios' as const, filtro: dosEventos() }] : []),
  ];
  const filtroDoTime = tem('time') ? doTime() : null;
  const bomb = tem('bomb') && recorte.mapa && bombsDoMapa(stats, recorte.mapa).length > 0 ? doBomb() : null;
  const ditoDoPeriodo = periodo.etapa ? doPeriodo.opcoes.find((o) => o.valor === periodo.etapa)!.nome : [periodo.inicio, periodo.fim].map(mostrarData).filter(Boolean).join(' / ');
  const ligados: Dito[] = [
    ...listas.filter((l) => l.filtro.valor !== '').map((l) => ({ texto: l.filtro.texto })),
    ...(comPeriodo ? [{ texto: ditoDoPeriodo }] : []),
    ...(filtroDoTime?.valor ? [{ texto: filtroDoTime.texto }] : []),
    ...(bomb?.valor ? [{ texto: bomb.texto }] : []),
  ];
  const opcoesDoLado = [{ valor: '', nome: t(F.todosOsLados) }, { valor: 'atk', nome: t(I.ataque) }, { valor: 'def', nome: t(I.defesa) }] as const;
  return {
    listas, time: filtroDoTime, bomb, doPeriodo, comDatas, comPeriodo, periodo, ligados,
    /** Embaixo do botão, no celular: sem o bomb, que é comprido e está escrito no bloco da resposta. */
    ligadosNoAlto: bomb?.valor ? ligados.slice(0, -1) : ligados,
    lado: tem('lado') ? { valor: lado, opcoes: opcoesDoLado, aoMudar: (v: Escolhas['lado']) => mudar({ lado: v, ordem: '' }), dito: opcoesDoLado.find((o) => o.valor === lado)!.nome } : null,
    temOQueLimpar: (tem('time') && !timeEhTela && time !== '') || recorte.mapa !== '' || marcados !== '' || comPeriodo || (tem('lado') && lado !== ''),
    limpar: () => {
      setQuerDatas(false);
      mudar(timeEhTela ? SEM_FILTROS : { ...SEM_FILTROS, time: '' });
    },
    mudarDatas: (parte: { inicio?: string; fim?: string }) => mudar(parte),
  };
}
type Controles = ReturnType<typeof useControles>;

const OLado = ({ c }: { c: Controles }) => {
  const t = useT();
  return c.lado && <Seg classe={classes('lado-seg', c.lado.valor !== '' && 'ligado')} rotulo={t(F.lado)} opcoes={c.lado.opcoes} valor={c.lado.valor} aoMudar={c.lado.aoMudar} />;
};

interface Props {
  stats: Stats;
  escolhas: Escolhas;
  quais: readonly QualFiltro[];
  tela: string;
  noCelular: boolean;
  /** No celular, a troca de aba: fica entre o botão dos filtros e o lado, que continua à vista. */
  antesDoLado: ReactNode;
  /** Na aba dos times o time aberto é a tela, e "Clear Filters" não o fecha. */
  timeEhTela: boolean;
}

export function FiltrosDosStats({ stats, escolhas, quais, tela, noCelular, antesDoLado, timeEhTela }: Props) {
  const t = useT();
  const c = useControles(stats, escolhas, quais, timeEhTela);
  const folha = useRef<HTMLDialogElement>(null);
  const { caixa, faixa, presa } = useFaixaPresa<HTMLDivElement>();
  const abrir = () => folha.current?.showModal();
  const datas = c.comDatas && <Datas inicio={c.periodo.inicio} fim={c.periodo.fim} aoMudar={c.mudarDatas} />;
  return (
    <>
      <div className="cabeca-f">
        <div className={classes('filtros', presa && 'presa')} ref={caixa} style={presa ?? undefined}>
          <div className="f-faixa" ref={faixa}>
            <div className="f-pc">
              {c.listas.map((l) => (l.de === 'um' ? <EscolhaDeUm key={l.filtro.id} filtro={l.filtro} /> : <EscolhaDeVarios key={l.filtro.id} filtro={l.filtro} />))}
              <Escolha rotulo={t(T.periodo)} valor={c.doPeriodo.valor} opcoes={c.doPeriodo.opcoes} aoMudar={c.doPeriodo.aoMudar} ligada={c.comPeriodo} />
              {datas}
              <span className="f-extras">
                <OLado c={c} />
                {c.time && <EscolhaDeUm filtro={c.time} />}
                {c.bomb && <EscolhaDeUm filtro={c.bomb} />}
              </span>
              {presa && (
                <button type="button" className="bt-mais" aria-haspopup="dialog" onClick={abrir}>
                  <IconeFiltro />
                  {t(F.maisFiltros)}
                </button>
              )}
              {c.temOQueLimpar && (
                <button type="button" className="link limpar-pc" onClick={c.limpar}>
                  {t(F.limpar)}
                </button>
              )}
            </div>
            {presa && <Onde tela={tela} escolhas={[]} lados={c.lado?.valor ? [{ texto: c.lado.dito }] : []} ativos={c.ligados} />}
            <div className="f-cel">
              <button type="button" className="bt-filtro" aria-haspopup="dialog" onClick={abrir}>
                <IconeFiltro />
                <span>{t(F.filtros)}</span>
                {c.ligados.length > 0 && <b>{c.ligados.length}</b>}
              </button>
              {c.ligadosNoAlto.length > 0 && (
                <p className="f-ativos">
                  <Ditos lista={c.ligadosNoAlto} />
                </p>
              )}
            </div>
          </div>
          <Folha c={c} folha={folha} datas={datas} />
        </div>
      </div>
      {antesDoLado}
      {noCelular && <OLado c={c} />}
    </>
  );
}

function Folha({ c, folha, datas }: { c: Controles; folha: React.RefObject<HTMLDialogElement | null>; datas: ReactNode }) {
  const t = useT();
  const [aberta, setAberta] = useState('');
  const titulo = `folha${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const fechar = () => folha.current?.close();
  const campo = (filtro: FiltroDeUm | FiltroDeVarios, lista: ReactNode) => (
    <div className="campo" key={filtro.id}>
      <span className="rot">{filtro.rotulo}</span>
      <span className="escolha">
        <button type="button" className={classes('escolha-bt', filtro.valor !== '' && 'ligado')} aria-expanded={aberta === filtro.id} aria-label={`${filtro.rotulo}: ${filtro.texto}`} onClick={() => setAberta((a) => (a === filtro.id ? '' : filtro.id))}>
          <span>
            <UmDito dito={filtro} />
          </span>
          <IconeChevron />
        </button>
      </span>
      {aberta === filtro.id && lista}
    </div>
  );
  const guardar = () => setAberta('');
  return (
    <dialog
      ref={folha}
      className="folha"
      aria-labelledby={titulo}
      onClose={guardar}
      onClick={(e) => {
        if (e.target === folha.current) fechar();
      }}
    >
      <div className="folha-dentro">
        <div className="folha-topo">
          <strong id={titulo}>{t(F.filtros)}</strong>
          <button type="button" aria-label={t(F.fechar)} onClick={fechar}>
            <IconeFechar />
          </button>
        </div>
        {c.listas.map((l) => campo(l.filtro, l.de === 'um' ? <ListaDeUm filtro={l.filtro} aoFechar={guardar} /> : <ListaDeVarios filtro={l.filtro} aoFechar={guardar} />))}
        <div className="campo">
          <span className="rot">{t(T.periodo)}</span>
          <Escolha rotulo={t(T.periodo)} valor={c.doPeriodo.valor} opcoes={c.doPeriodo.opcoes} aoMudar={c.doPeriodo.aoMudar} ligada={c.comPeriodo} />
          {datas}
        </div>
        {c.time && campo(c.time, <ListaDeUm filtro={c.time} aoFechar={guardar} />)}
        {c.bomb && campo(c.bomb, <ListaDeUm filtro={c.bomb} aoFechar={guardar} />)}
        <div className="folha-pe">
          <Botao variante="primario" grande onClick={fechar}>
            {t(F.verResultado)}
          </Botao>
          {c.temOQueLimpar && (
            <Botao className="limpar" onClick={c.limpar}>
              {t(F.limpar)}
            </Botao>
          )}
        </div>
      </div>
    </dialog>
  );
}
