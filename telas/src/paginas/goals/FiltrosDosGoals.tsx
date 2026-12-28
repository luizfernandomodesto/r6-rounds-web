/**
 * Os filtros dos goals: de quem são e o lado. Os da planilha (mapas, tier, adversário, período) não valem aqui. O lugar é o das outras
 * telas: a fila embaixo do título no computador; no celular o botão "Filters" na ponta e o lado embaixo.
 */
import { useRef } from 'react';
import type { Lado } from '../../../../shared/painel/src/index.ts';
import { AvatarDoJogador } from '../../componentes/Avatar';
import { Botao } from '../../componentes/Botao';
import { Ditos } from '../../componentes/Ditos';
import { EscolhaDeVarios, type FiltroDeVarios, ListaDeVarios } from '../../componentes/EscolhaDeVarios';
import { type FiltroDeUma, Onde } from '../../componentes/Filtros';
import { classes } from '../../componentes/classes';
import { IconeFechar, IconeFiltro } from '../../componentes/Icones';
import { LogoDa100T } from '../../componentes/Marca';
import { estaMarcada } from '../../componentes/marcadas';
import { Seg } from '../../componentes/Seg';
import { useT } from '../../nucleo/lingua';
import { useFaixaPresa } from '../../nucleo/useFaixaPresa';
import { lerLado } from '../../nucleo/useFiltroDeLado';
import { useFiltroDaPagina } from '../../nucleo/useFiltros';
import { navegar, useEndereco } from '../../nucleo/rota';
import { comum } from '../../textos/comum';
import { filtros as F } from '../../textos/filtros';
import { goals as T } from '../../textos/goals';
import { O_TIME } from './contas';
import type { JogadorDaLista } from './Formulario';

/** Até quantos nomes cabem no botão antes de "3 Selected". */
const NO_BOTAO = 2;

export interface EscolhasDosGoals {
  para: string;
  lado: Lado | '';
  tem: boolean;
  limpar: () => void;
  filtroDeQuem: FiltroDeVarios;
  filtroDeLado: FiltroDeUma;
}

/** As escolhas ficam no endereço, com nome próprio: não se misturam com as das outras telas. `jogadores`: todos os que têm coluna. */
export function useEscolhasDosGoals(jogadores: readonly JogadorDaLista[], comTime: boolean): EscolhasDosGoals {
  const t = useT();
  const { caminho } = useEndereco();
  const [pedidos, mudarPara] = useFiltroDaPagina('gpara');
  const [pedidoDeLado, mudarLado] = useFiltroDaPagina('glado');
  const opcoes = [
    ...(comTime ? [{ valor: O_TIME, nome: t(T.time), imagem: <LogoDa100T /> }] : []),
    ...jogadores.map(({ nome, indice }) => ({ valor: nome, nome, imagem: <AvatarDoJogador nome={nome} indice={indice} /> })),
  ];
  // um nome que não existe no quadro (link antigo) não deixa a tela vazia
  const marcados = opcoes.filter((o) => estaMarcada(pedidos, o.valor));
  const para = marcados.map((o) => o.valor).join(',');
  const lado = lerLado(pedidoDeLado);
  return {
    para,
    lado,
    tem: para !== '' || lado !== '',
    limpar: () => {
      const p = new URLSearchParams(window.location.search);
      p.delete('gpara');
      p.delete('glado');
      const resto = p.toString();
      navegar(caminho + (resto ? `?${resto}` : ''), { trocar: true });
    },
    filtroDeQuem: {
      id: 'gpara',
      rotulo: t(T.jogadores),
      valor: para,
      texto: marcados.length === 0 ? t(T.todos) : marcados.length <= NO_BOTAO ? marcados.map((o) => o.nome).join(', ') : t(T.nEscolhidos, { n: marcados.length }),
      ...(marcados.length === 1 && { imagem: marcados[0]!.imagem }),
      todos: t(T.todos),
      grupos: [{ nome: '', opcoes }],
      aoMudar: mudarPara,
    },
    filtroDeLado: {
      id: 'glado',
      rotulo: t(F.lado),
      valor: lado,
      emFila: true,
      opcoes: [
        { valor: '', nome: t(F.todosOsLados) },
        { valor: 'atk', nome: t(T.ataque) },
        { valor: 'def', nome: t(T.defesa) },
      ],
      aoMudar: mudarLado,
    },
  };
}

export const LadoDosGoals = ({ filtro: e }: { filtro: FiltroDeUma }) => (
  <Seg classe={classes('lado-seg', e.valor !== '' && 'ligado')} rotulo={e.rotulo} opcoes={e.opcoes} valor={e.valor} aoMudar={e.aoMudar} />
);

/** `comQuem`: há mais de um para escolher (um Player pode ver só a coluna dele). */
export function FiltrosDosGoals({ escolhas: { tem, limpar, filtroDeQuem, filtroDeLado }, comQuem }: { escolhas: EscolhasDosGoals; comQuem: boolean }) {
  const t = useT();
  const folha = useRef<HTMLDialogElement>(null);
  const { caixa, faixa, presa } = useFaixaPresa<HTMLDivElement>();
  const quantos = Number(filtroDeQuem.valor !== '') + Number(filtroDeLado.valor !== '');
  const deQuem = filtroDeQuem.valor === '' ? [] : [filtroDeQuem];
  const doLado = filtroDeLado.opcoes.filter((o) => o.valor !== '' && o.valor === filtroDeLado.valor).map((o) => ({ texto: o.nome }));
  const fechar = () => folha.current?.close();
  return (
    <div className={classes('filtros', presa && 'presa')} ref={caixa} style={presa ?? undefined}>
      <div className="f-faixa" ref={faixa}>
        <div className="f-pc">
          {comQuem && <EscolhaDeVarios filtro={filtroDeQuem} />}
          <LadoDosGoals filtro={filtroDeLado} />
          {tem && (
            <button type="button" className="link limpar-pc" onClick={limpar}>
              {t(F.limpar)}
            </button>
          )}
        </div>
        {presa && <Onde tela={t(comum.goals)} escolhas={[]} foraDaFila={[]} lados={doLado} ativos={deQuem} />}
        <div className="f-cel" hidden={!comQuem}>
          <button type="button" className="bt-filtro" aria-haspopup="dialog" onClick={() => folha.current?.showModal()}>
            <IconeFiltro />
            <span>{t(F.filtros)}</span>
            {quantos > 0 && <b>{quantos}</b>}
          </button>
          {deQuem.length > 0 && (
            <p className="f-ativos">
              <Ditos lista={deQuem} />
            </p>
          )}
        </div>
      </div>
      <dialog
        ref={folha}
        className="folha"
        aria-label={t(F.filtros)}
        onClick={(e) => {
          if (e.target === folha.current) fechar();
        }}
      >
        <div className="folha-dentro">
          <div className="folha-topo">
            <strong>{t(F.filtros)}</strong>
            <button type="button" aria-label={t(F.fechar)} onClick={fechar}>
              <IconeFechar />
            </button>
          </div>
          <div className="campo">
            <span className="rot">{filtroDeQuem.rotulo}</span>
            <ListaDeVarios filtro={filtroDeQuem} />
          </div>
          <div className="folha-pe">
            <Botao variante="primario" grande onClick={fechar}>
              {t(F.verResultado)}
            </Botao>
            {quantos > 0 && (
              <Botao className="limpar" onClick={limpar}>
                {t(F.limpar)}
              </Botao>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
