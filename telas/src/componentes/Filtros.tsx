import { type RefObject, useId, useRef, useState } from 'react';
import type { FiltrosComuns } from '../nucleo/filtros';
import { useT } from '../nucleo/lingua';
import { semFiltros } from '../nucleo/pool';
import { navegar, useEndereco } from '../nucleo/rota';
import { useFiltrosComuns } from '../nucleo/useFiltros';
import { filtros as F } from '../textos/filtros';
import { Adversarios } from './Adversarios';
import { Botao } from './Botao';
import { Escolha, type Opcao } from './Campo';
import { classes } from './classes';
import { Datas } from './Datas';
import { EscolhaDeMapas, ListaDeMapas, useMapasEmPalavras } from './EscolhaDeMapas';
import { IconeChevron, IconeFechar, IconeFiltro } from './Icones';
import { useBalao } from './useBalao';

/** O que muda no endereço quando a pessoa escolhe cada coisa. */
export function mudancaDeTier(valor: string): Partial<FiltrosComuns> | null {
  if (valor === '') return { tiers: [true, true, true] };
  if (valor === '1' || valor === '2' || valor === '3') return { tiers: [valor === '1', valor === '2', valor === '3'] };
  return null;
}
export const mudancaDeAdversario = (nomes: readonly string[]): Partial<FiltrosComuns> => ({ porAdversario: nomes.length > 0, adversarios: nomes });

/** Até quantos nomes cabem no botão antes de "3 opponents". */
const NO_BOTAO = 2;

/** "" = todos; "1", "2", "3" = um só; "x13" = mais de um (só chega por um link). */
export function valorDoTier(tiers: FiltrosComuns['tiers']): string {
  if (tiers.every(Boolean)) return '';
  const lista = tiers.map((l, i) => (l ? String(i + 1) : '')).join('');
  return lista.length === 1 ? lista : `x${lista}`;
}

/** Um filtro só de uma tela (mapa, lado...), mostrado junto dos três de sempre. "" é o padrão. */
export interface FiltroExtra {
  /** O nome no endereço. */
  id: string;
  rotulo: string;
  valor: string;
  opcoes: readonly Opcao[];
  aoMudar: (v: string) => void;
}

/** 2031-01-05 -> 01/05/31 */
const dataCurta = (iso: string): string => (iso ? `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(2, 4)}` : '');

/** Quantos dos três filtros estão diferentes do padrão. */
export const quantosFiltros = (f: FiltrosComuns): number =>
  Number(f.porAdversario && f.adversarios.length > 0) + Number(!f.porAdversario && !f.tiers.every(Boolean)) + Number(Boolean(f.periodo || f.inicio || f.fim));

function useControles(adversarios: readonly string[], extras: readonly FiltroExtra[]) {
  const t = useT();
  const { filtros: f, mudar, limpar } = useFiltrosComuns();
  const { caminho } = useEndereco();
  const mapas = useMapasEmPalavras();
  const [querDatas, setQuerDatas] = useState(false);
  const tier = valorDoTier(f.tiers);
  const opcoesDeTier: Opcao[] = [
    { valor: '', nome: t(F.todosOsTiers) },
    { valor: '1', nome: t(F.tierN, { n: 1 }) },
    { valor: '2', nome: t(F.tierN, { n: 2 }) },
    { valor: '3', nome: t(F.tierN, { n: 3 }) },
  ];
  if (tier.startsWith('x')) opcoesDeTier.push({ valor: tier, nome: tier === 'x' ? t(F.nenhumTier) : t(F.tiersVarios, { lista: [...tier.slice(1)].join(', ') }) });

  const comDatas = !f.periodo && (querDatas || f.inicio !== '' || f.fim !== '');
  const periodo = f.periodo || (comDatas ? 'datas' : '');
  const opcoesDePeriodo: Opcao[] = [
    { valor: '', nome: t(F.todoOPeriodo) },
    { valor: '30', nome: t(F.ultimos30) },
    { valor: '7', nome: t(F.ultimos7) },
    { valor: 'datas', nome: t(F.outrasDatas) },
  ];
  const mudarPeriodo = (v: string) => {
    setQuerDatas(v === 'datas');
    if (v === 'datas') mudar({ periodo: '' });
    else mudar({ periodo: v === '7' || v === '30' ? v : '', inicio: '', fim: '' });
  };
  const marcados = f.porAdversario ? f.adversarios : [];
  const atual = marcados.length > NO_BOTAO ? t(F.nAdversarios, { n: marcados.length }) : marcados.join(', ');
  // os três de sempre e os da tela somem de uma vez só
  const limparTudo = () => {
    setQuerDatas(false);
    if (!extras.length) return limpar();
    const p = new URLSearchParams(window.location.search);
    for (const e of extras) p.delete(e.id);
    navegar(caminho + semFiltros(caminho, p.toString()), { trocar: true });
  };
  return {
    f,
    /** Os adversários marcados, em palavras; "" = todos. */
    atual,
    marcados,
    adversarios,
    extras,
    mapas,
    quantos: quantosFiltros(f) + Number(!mapas.padrao) + extras.filter((e) => e.valor !== '').length,
    tier,
    opcoesDeTier,
    periodo,
    opcoesDePeriodo,
    comDatas,
    mudar,
    mudarTier: (v: string) => {
      const m = mudancaDeTier(v);
      if (m) mudar(m);
    },
    mudarPeriodo,
    limpar: limparTudo,
  };
}

type Controles = ReturnType<typeof useControles>;

/** No computador: o adversário abre um balão com busca, recentes e A a Z. */
function EscolhaDeAdversario({ c }: { c: Controles }) {
  const t = useT();
  const { aberto, alternar, fechar, caixa, botao } = useBalao<HTMLSpanElement>();
  return (
    <span className="escolha adv-escolha" ref={caixa}>
      <button type="button" ref={botao} className={classes('escolha-bt', c.atual && 'ligado')} aria-expanded={aberto} aria-label={`${t(F.adversario)}: ${c.atual || t(F.todos)}`} onClick={alternar}>
        <span>{c.atual || t(F.todos)}</span>
        <IconeChevron />
      </button>
      {aberto && (
        <div className="balao">
          <Adversarios todos={c.adversarios} escolhidos={c.marcados} aoMudar={(nomes) => c.mudar(mudancaDeAdversario(nomes))} aoFechar={fechar} />
        </div>
      )}
    </span>
  );
}

/** O que está escolhido agora, em palavras, para o celular (onde os filtros ficam atrás do botão). */
function escolhidos(c: Controles): string[] {
  const lista: string[] = [];
  if (!c.mapas.padrao) lista.push(c.mapas.texto);
  if (c.atual) lista.push(c.atual);
  else if (c.tier !== '') lista.push(c.opcoesDeTier.find((o) => o.valor === c.tier)?.nome ?? '');
  if (c.f.periodo) lista.push(c.opcoesDePeriodo.find((o) => o.valor === c.f.periodo)?.nome ?? '');
  else if (c.f.inicio || c.f.fim) lista.push([dataCurta(c.f.inicio), dataCurta(c.f.fim)].filter(Boolean).join(' / '));
  for (const e of c.extras) if (e.valor !== '') lista.push(e.opcoes.find((o) => o.valor === e.valor)?.nome ?? '');
  return lista.filter(Boolean);
}

/** A folha com todos os filtros: no celular é o único jeito; no computador, o "mais filtros" das telas com muitos. */
function FolhaDeFiltros({ c, folha }: { c: Controles; folha: RefObject<HTMLDialogElement | null> }) {
  const t = useT();
  const [lista, setLista] = useState(false);
  const [listaDeMapas, setListaDeMapas] = useState(false);
  const titulo = `folha${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const n = c.quantos;
  const ativos = escolhidos(c);
  const fechar = () => folha.current?.close();
  return (
    <>
      <div className="f-cel">
        <button type="button" className="bt-filtro" aria-haspopup="dialog" onClick={() => folha.current?.showModal()}>
          <IconeFiltro />
          <span>{t(F.filtros)}</span>
          {n > 0 && <b>{n}</b>}
        </button>
        {ativos.length > 0 && <p className="f-ativos">{ativos.join(', ')}</p>}
      </div>
      <dialog
        ref={folha}
        className="folha"
        aria-labelledby={titulo}
        onClose={() => {
          setLista(false);
          setListaDeMapas(false);
        }}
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
          <div className="campo">
            <span className="rot">{t(F.mapas)}</span>
            <span className="escolha">
              <button type="button" className={classes('escolha-bt', !c.mapas.padrao && 'ligado')} aria-expanded={listaDeMapas} aria-label={`${t(F.mapas)}: ${c.mapas.texto}`} onClick={() => setListaDeMapas((a) => !a)}>
                <span>{c.mapas.texto}</span>
                <IconeChevron />
              </button>
            </span>
            {listaDeMapas && <ListaDeMapas />}
          </div>
          {c.extras.map((e) => (
            <div className="campo" key={e.id}>
              <span className="rot">{e.rotulo}</span>
              <Escolha rotulo={e.rotulo} valor={e.valor} opcoes={e.opcoes} aoMudar={e.aoMudar} />
            </div>
          ))}
          <div className="campo">
            <span className="rot">{t(F.tier)}</span>
            <Escolha rotulo={t(F.tier)} valor={c.tier} opcoes={c.opcoesDeTier} aoMudar={c.mudarTier} desligada={c.atual !== ''} />
            {c.atual !== '' && <p className="nota">{t(F.tierNaoConta)}</p>}
          </div>
          <div className="campo">
            <span className="rot">{t(F.adversario)}</span>
            <span className="escolha">
              <button type="button" className={classes('escolha-bt', c.atual && 'ligado')} aria-expanded={lista} aria-label={`${t(F.adversario)}: ${c.atual || t(F.todos)}`} onClick={() => setLista((a) => !a)}>
                <span>{c.atual || t(F.todos)}</span>
                <IconeChevron />
              </button>
            </span>
            {lista && (
              <Adversarios todos={c.adversarios} escolhidos={c.marcados} aoMudar={(nomes) => c.mudar(mudancaDeAdversario(nomes))} aoFechar={() => setLista(false)} />
            )}
          </div>
          <div className="campo">
            <span className="rot">{t(F.periodo)}</span>
            <Escolha rotulo={t(F.periodo)} valor={c.periodo} opcoes={c.opcoesDePeriodo} aoMudar={c.mudarPeriodo} />
            {c.comDatas && <Datas inicio={c.f.inicio} fim={c.f.fim} aoMudar={c.mudar} />}
          </div>
          <Botao variante="primario" grande onClick={fechar}>
            {t(F.verResultado)}
          </Botao>
          {n > 0 && (
            <Botao className="limpar" onClick={c.limpar}>
              {t(F.limpar)}
            </Botao>
          )}
        </div>
      </dialog>
    </>
  );
}

/**
 * Os mapas e os três filtros de sempre, que ficam no endereço: em fila no computador, num botão só no celular. Uma tela com muitos diz em
 * "principais" os que ficam à vista no computador; o resto (e os três de sempre) vai para o "mais filtros". Com `extrasNaPagina`, no
 * computador a página mostra os dela em outro lugar (no celular eles continuam na folha).
 */
export function Filtros({
  adversarios,
  extras = [],
  principais,
  extrasNaPagina = false,
}: {
  adversarios: readonly string[];
  extras?: readonly FiltroExtra[];
  principais?: readonly string[];
  extrasNaPagina?: boolean;
}) {
  const t = useT();
  const c = useControles(adversarios, extras);
  const folha = useRef<HTMLDialogElement>(null);
  const aVista = extrasNaPagina ? [] : principais ? extras.filter((e) => principais.includes(e.id)) : extras;
  const escondidos = principais ? c.quantos - aVista.filter((e) => e.valor !== '').length : 0;
  return (
    <div className="filtros">
      <div className="f-pc">
        {c.quantos > 0 && (
          <button type="button" className="link limpar-pc" onClick={c.limpar}>
            {t(F.limpar)}
          </button>
        )}
        <EscolhaDeMapas />
        {aVista.map((e) => (
          <Escolha key={e.id} rotulo={e.rotulo} valor={e.valor} opcoes={e.opcoes} aoMudar={e.aoMudar} />
        ))}
        {principais ? (
          <button type="button" className="bt-mais" aria-haspopup="dialog" onClick={() => folha.current?.showModal()}>
            <IconeFiltro />
            {t(F.maisFiltros)}
            {escondidos > 0 && <b>{escondidos}</b>}
          </button>
        ) : (
          <>
            <Escolha rotulo={t(F.tier)} valor={c.tier} opcoes={c.opcoesDeTier} aoMudar={c.mudarTier} desligada={c.atual !== ''} />
            <EscolhaDeAdversario c={c} />
            <Escolha rotulo={t(F.periodo)} valor={c.periodo} opcoes={c.opcoesDePeriodo} aoMudar={c.mudarPeriodo} />
            {c.comDatas && <Datas inicio={c.f.inicio} fim={c.f.fim} aoMudar={c.mudar} />}
          </>
        )}
      </div>
      <FolhaDeFiltros c={c} folha={folha} />
    </div>
  );
}
