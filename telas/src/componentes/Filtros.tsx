import { type RefObject, useId, useRef, useState } from 'react';
import type { FiltrosComuns } from '../nucleo/filtros';
import { useT } from '../nucleo/lingua';
import { useFaixaPresa } from '../nucleo/useFaixaPresa';
import { useFiltrosComuns } from '../nucleo/useFiltros';
import { filtros as F } from '../textos/filtros';
import { Adversarios } from './Adversarios';
import { Botao } from './Botao';
import { Escolha, type Opcao } from './Campo';
import { classes } from './classes';
import { Datas } from './Datas';
import { type Dito, Ditos, UmDito } from './Ditos';
import { EscolhaDeMapas, ListaDeMapas, useMapasEmPalavras } from './EscolhaDeMapas';
import { EscolhaDeTier, ListaDeTiers, useTiersEmPalavras } from './EscolhaDeTier';
import { EscolhaDeVarios, type FiltroDeVarios, ListaDeVarios } from './EscolhaDeVarios';
import { IconeChevron, IconeFechar, IconeFiltro, IconeSubir } from './Icones';
import { PERIODOS } from './periodos';
import { Seg } from './Seg';
import { useBalao } from './useBalao';

export const mudancaDeAdversario = (nomes: readonly string[]): Partial<FiltrosComuns> => ({ porAdversario: nomes.length > 0, adversarios: nomes });

/** Até quantos nomes cabem no botão antes de "3 opponents". */
const NO_BOTAO = 2;

/** Um filtro só de uma tela em que se escolhe uma opção (lado, resultado...). "" é o padrão. */
export interface FiltroDeUma {
  /** O nome no endereço. */
  id: string;
  rotulo: string;
  valor: string;
  opcoes: readonly Opcao[];
  /** Poucas opções: em vez de uma lista, todas à vista, em fila (o lado). No celular elas ficam fora da folha. */
  emFila?: boolean;
  aoMudar: (v: string) => void;
}

/** Um filtro só de uma tela, mostrado depois dos quatro de sempre: de uma opção ou, com `grupos`, de várias. */
export type FiltroExtra = FiltroDeUma | FiltroDeVarios;

export const naFila = (e: FiltroExtra): boolean => 'emFila' in e && e.emFila === true;

/** O que está escolhido num filtro da tela, em palavras. */
const nomeDoExtra = (e: FiltroExtra): Dito => {
  if ('grupos' in e && !e.umaSo) return e;
  // um valor do endereço que não é nenhuma opção não tem o que dizer
  const escolhida = ('grupos' in e ? e.grupos.flatMap((g) => g.opcoes) : e.opcoes).find((o) => o.valor === e.valor);
  return { texto: escolhida?.nome ?? '', imagem: escolhida?.imagem };
};

const ListaDeUma = ({ filtro: e }: { filtro: FiltroDeUma }) => <Escolha rotulo={e.rotulo} valor={e.valor} opcoes={e.opcoes} aoMudar={e.aoMudar} ligada={e.valor !== ''} />;

/** Um filtro da tela à vista. */
export function EscolhaExtra({ filtro: e }: { filtro: FiltroExtra }) {
  if ('grupos' in e) return <EscolhaDeVarios filtro={e} />;
  if (e.emFila) return <Seg classe={classes('lado-seg', e.valor !== '' && 'ligado')} rotulo={e.rotulo} opcoes={e.opcoes} valor={e.valor} aoMudar={e.aoMudar} />;
  return <ListaDeUma filtro={e} />;
}

/** 2031-01-05 -> 01/05/31 */
const dataCurta = (iso: string): string => (iso ? `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(2, 4)}` : '');

/** Quantos dos três filtros estão diferentes do padrão. */
export const quantosFiltros = (f: FiltrosComuns): number =>
  Number(f.porAdversario && f.adversarios.length > 0) + Number(!f.porAdversario && !f.tiers.every(Boolean)) + Number(Boolean(f.periodo || f.inicio || f.fim));

function useControles(adversarios: readonly string[], extras: readonly FiltroExtra[]) {
  const t = useT();
  const { filtros: f, mudar, limpar } = useFiltrosComuns();
  const mapas = useMapasEmPalavras();
  const tier = useTiersEmPalavras(f.tiers);
  const [querDatas, setQuerDatas] = useState(false);
  const comDatas = !f.periodo && (querDatas || f.inicio !== '' || f.fim !== '');
  const periodo = f.periodo || (comDatas ? 'datas' : '');
  const opcoesDePeriodo: Opcao[] = PERIODOS.map(({ valor, nome }) => ({ valor, nome: t(nome) }));
  const mudarPeriodo = (v: string) => {
    setQuerDatas(v === 'datas');
    if (v === 'datas') mudar({ periodo: '' });
    else mudar({ periodo: v === '7' || v === '30' ? v : '', inicio: '', fim: '' });
  };
  const marcados = f.porAdversario ? f.adversarios : [];
  const atual = marcados.length > NO_BOTAO ? t(F.nAdversarios, { n: marcados.length }) : marcados.join(', ');
  // os de sempre e os da tela somem de uma vez só
  const limparTudo = () => {
    setQuerDatas(false);
    limpar(extras.map((e) => e.id));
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
    periodo,
    opcoesDePeriodo,
    comDatas,
    /** Algum período escolhido, pronto ou por datas. */
    comPeriodo: Boolean(f.periodo || f.inicio || f.fim),
    mudar,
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

/** O que está ligado agora, em palavras, menos o que está à vista em fila (o lado): onde os filtros ficam atrás de um botão. */
function ligados(c: Controles): Dito[] {
  const lista: string[] = c.mapas.padrao ? [] : [c.mapas.texto];
  if (c.atual) lista.push(c.atual);
  else if (!c.tier.padrao) lista.push(c.tier.texto);
  if (c.f.periodo) lista.push(c.opcoesDePeriodo.find((o) => o.valor === c.f.periodo)?.nome ?? '');
  else if (c.f.inicio || c.f.fim) lista.push([dataCurta(c.f.inicio), dataCurta(c.f.fim)].filter(Boolean).join(' / '));
  const daTela = c.extras.filter((e) => e.valor !== '' && !naFila(e)).map(nomeDoExtra);
  return [...lista.map((texto) => ({ texto })), ...daTela].filter((d) => d.texto);
}

/** No celular os filtros são um botão, com o que está ligado embaixo. */
function BotaoDaFolha({ c, ativos, abrir }: { c: Controles; ativos: readonly Dito[]; abrir: () => void }) {
  const t = useT();
  return (
    <div className="f-cel">
      <button type="button" className="bt-filtro" aria-haspopup="dialog" onClick={abrir}>
        <IconeFiltro />
        <span>{t(F.filtros)}</span>
        {c.quantos > 0 && <b>{c.quantos}</b>}
      </button>
      {ativos.length > 0 && (
        <p className="f-ativos">
          <Ditos lista={ativos} />
        </p>
      )}
    </div>
  );
}

/** A folha com todos os filtros: no celular é o único jeito; no computador, o "mais filtros" das telas com muitos. */
function FolhaDeFiltros({ c, folha }: { c: Controles; folha: RefObject<HTMLDialogElement | null> }) {
  const t = useT();
  const [lista, setLista] = useState(false);
  const [listaDeMapas, setListaDeMapas] = useState(false);
  const [listaDeTiers, setListaDeTiers] = useState(false);
  // o filtro da tela com a lista aberta
  const [listaDoExtra, setListaDoExtra] = useState('');
  const titulo = `folha${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const fechar = () => folha.current?.close();
  return (
    <dialog
      ref={folha}
      className="folha"
      aria-labelledby={titulo}
      onClose={() => {
        setLista(false);
        setListaDeMapas(false);
        setListaDeTiers(false);
        setListaDoExtra('');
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
          {listaDeMapas && <ListaDeMapas aoFechar={() => setListaDeMapas(false)} />}
        </div>
        <div className="campo">
          <span className="rot">{t(F.tier)}</span>
          <span className="escolha">
            <button
              type="button"
              className={classes('escolha-bt', !c.tier.padrao && c.atual === '' && 'ligado')}
              aria-expanded={listaDeTiers && c.atual === ''}
              aria-label={`${t(F.tier)}: ${c.tier.texto}`}
              disabled={c.atual !== ''}
              onClick={() => setListaDeTiers((a) => !a)}
            >
              <span>{c.tier.texto}</span>
              <IconeChevron />
            </button>
          </span>
          {c.atual !== '' ? <p className="nota">{t(F.tierNaoConta)}</p> : listaDeTiers && <ListaDeTiers tiers={c.f.tiers} aoMudar={c.mudar} />}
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
          <Escolha rotulo={t(F.periodo)} valor={c.periodo} opcoes={c.opcoesDePeriodo} aoMudar={c.mudarPeriodo} ligada={c.comPeriodo} />
          {c.comDatas && <Datas inicio={c.f.inicio} fim={c.f.fim} aoMudar={c.mudar} />}
        </div>
        {c.extras.map((e) => (
          <div className="campo" key={e.id}>
            <span className="rot">{e.rotulo}</span>
            {'grupos' in e ? (
              <>
                <span className="escolha">
                  <button type="button" className={classes('escolha-bt', e.valor !== '' && 'ligado')} aria-expanded={listaDoExtra === e.id} aria-label={`${e.rotulo}: ${e.texto}`} onClick={() => setListaDoExtra((a) => (a === e.id ? '' : e.id))}>
                    <span>
                      <UmDito dito={e} />
                    </span>
                    <IconeChevron />
                  </button>
                </span>
                {listaDoExtra === e.id && <ListaDeVarios filtro={e} aoFechar={() => setListaDoExtra('')} />}
              </>
            ) : (
              <ListaDeUma filtro={e} />
            )}
          </div>
        ))}
        <div className="folha-pe">
          <Botao variante="primario" grande onClick={fechar}>
            {t(F.verResultado)}
          </Botao>
          {c.quantos > 0 && (
            <Botao className="limpar" onClick={c.limpar}>
              {t(F.limpar)}
            </Botao>
          )}
        </div>
      </div>
    </dialog>
  );
}

/**
 * Sobe para o começo da página; o foco vai junto, porque o botão some.
 * Um filtro ligado com a fila presa pode dar mais uma linha ao topo quando ela se solta: sem a compensação do navegador, a subida não para antes dele.
 */
function subir(): void {
  // no "body": na raiz o Chrome não obedece
  const { style } = document.body;
  style.setProperty('overflow-anchor', 'none');
  window.addEventListener('scrollend', () => style.removeProperty('overflow-anchor'), { once: true });
  document.getElementById('conteudo')?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/**
 * A ponta da faixa presa: em que tela a pessoa está e o que não se vê na fila. Um toque volta ao alto, onde se muda isso.
 * `lados` é o que está escolhido em fila (o lado): só é dito onde os botões dele não aparecem. No celular, onde a fila é um botão,
 * embaixo vem tudo o que está ligado.
 */
export function Onde({ tela, escolhas, foraDaFila, lados, ativos }: { tela: string; escolhas: readonly Dito[]; foraDaFila: readonly Dito[]; lados: readonly Dito[]; ativos: readonly Dito[] }) {
  const t = useT();
  const dito = (e: Dito, classe?: string) => (
    <span key={e.texto} className={classe}>
      <UmDito dito={e} />
    </span>
  );
  return (
    <button type="button" className="f-onde" title={t(F.voltarAoTopo)} onClick={subir}>
      <span className="f-sobe">
        <IconeSubir />
      </span>
      <span className="f-textos">
        <span className="f-tela">
          <b className={classes(escolhas.length > 0 && 'f-so-pc')}>{tela}</b>
          {escolhas.map((e) => dito(e))}
          {foraDaFila.map((e) => dito(e, 'f-so-pc'))}
          {lados.map((e) => dito(e, 'f-dito'))}
        </span>
        {ativos.length > 0 && (
          <span className="f-ligados">
            <Ditos lista={ativos} />
          </span>
        )}
      </span>
      <span className="so-leitor">{t(F.voltarAoTopo)}</span>
    </button>
  );
}

export interface FiltrosDaTela {
  adversarios: readonly string[];
  /** O nome da tela. */
  tela: string;
  /** O que foi escolhido em outro controle da página (o jogador): a faixa presa diz. */
  escolhas?: readonly Dito[];
  /** Os filtros só desta tela, na ordem da fila. */
  extras?: readonly FiltroExtra[];
  /** Numa tela com muitos, os dela que ficam à vista no computador; o resto vai para o "mais filtros". */
  principais?: readonly string[];
}

/**
 * Os filtros de uma tela, que ficam no endereço: em fila no computador, num botão só no celular. A ordem é a mesma em toda parte: os
 * quatro de sempre (mapas, tier, adversário e período), nunca escondidos, depois os da tela. "Clear Filters" vai no fim: ao aparecer,
 * não tira nenhum do lugar. O lugar da fila na página é do Topo.
 *
 * Ao rolar, a fila fica presa no alto (ver useFaixaPresa): ninguém chega ao fim da página sem lembrar do que filtrou.
 */
export function Filtros({ adversarios, tela, escolhas = [], extras = [], principais }: FiltrosDaTela) {
  const t = useT();
  const c = useControles(adversarios, extras);
  const folha = useRef<HTMLDialogElement>(null);
  const { caixa, faixa, presa } = useFaixaPresa<HTMLDivElement>();
  const abrirFolha = () => folha.current?.showModal();
  const aVista = principais ? extras.filter((e) => principais.includes(e.id)) : extras;
  // no computador, o que filtra e não está na fila: a faixa diz em palavras
  const foraDaFila = extras.filter((e) => e.valor !== '' && !aVista.includes(e)).map(nomeDoExtra);
  const ativos = ligados(c);
  const lados = extras.filter((e) => naFila(e) && e.valor !== '').map(nomeDoExtra);
  return (
    <div className={classes('filtros', presa && 'presa')} ref={caixa} style={presa ?? undefined}>
      <div className="f-faixa" ref={faixa}>
        <div className="f-pc">
          <EscolhaDeMapas />
          <EscolhaDeTier tiers={c.f.tiers} aoMudar={c.mudar} desligada={c.atual !== ''} />
          <EscolhaDeAdversario c={c} />
          <Escolha rotulo={t(F.periodo)} valor={c.periodo} opcoes={c.opcoesDePeriodo} aoMudar={c.mudarPeriodo} ligada={c.comPeriodo} />
          {c.comDatas && <Datas inicio={c.f.inicio} fim={c.f.fim} aoMudar={c.mudar} />}
          <span className="f-extras">
            {aVista.map((e) => (
              <EscolhaExtra key={e.id} filtro={e} />
            ))}
          </span>
          {/* sem "principais", só na faixa apertada, onde os filtros desligados saem da fila */}
          {(principais || presa) && (
            <button type="button" className={classes('bt-mais', !principais && 'f-todos')} aria-haspopup="dialog" onClick={abrirFolha}>
              <IconeFiltro />
              {t(F.maisFiltros)}
              {foraDaFila.length > 0 && <b>{foraDaFila.length}</b>}
            </button>
          )}
          {c.quantos > 0 && (
            <button type="button" className="link limpar-pc" onClick={c.limpar}>
              {t(F.limpar)}
            </button>
          )}
        </div>
        {presa && <Onde tela={tela} escolhas={escolhas} foraDaFila={foraDaFila.filter((d) => d.texto)} lados={lados} ativos={ativos} />}
        <BotaoDaFolha c={c} ativos={ativos} abrir={abrirFolha} />
      </div>
      <FolhaDeFiltros c={c} folha={folha} />
    </div>
  );
}
