/** O que as telas de Rounds têm em comum: os filtros da lista, o topo com "Rounds | Duels" e as peças da faixa. */
import { useMemo } from 'react';
import { adversariosDoPeriodo, bombCurto, type Dados, formatarDia } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Vazio } from '../../componentes/Estados';
import { type FiltroExtra, Filtros } from '../../componentes/Filtros';
import { IconeSeta } from '../../componentes/Icones';
import { CAMINHOS } from '../../nucleo/destinos';
import { paraAsContas } from '../../nucleo/filtros';
import { type ScrimEscolhido, scrimDoEndereco } from '../../nucleo/scrim';
import { useT } from '../../nucleo/lingua';
import { Link, navegar, useEndereco } from '../../nucleo/rota';
import { useFiltroDaPagina, useFiltrosComuns } from '../../nucleo/useFiltros';
import { usePool } from '../../nucleo/usePool';
import { useVisao } from '../../nucleo/visao';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { rounds as T } from '../../textos/rounds';
import { Selo } from '../comuns/Atualizado';
import { type FiltroDeRoundsDaTela, ladoDaTela, mapasEBombsDosDados, resultadoDaTela } from './contas';

/** O filtro de bomb (no endereço). Os dados já vêm só com os mapas escolhidos; com um só, os bombs são os dele. */
export function useFiltroDeBomb(dados: Dados): { bomb: string; mapa: string; extra: FiltroExtra } {
  const t = useT();
  const [, mudarMapa] = useFiltroDaPagina('mapa');
  const [bomb, mudarBomb] = useFiltroDaPagina('bomb');
  const mapas = useMemo(() => mapasEBombsDosDados(dados), [dados]);
  const { escolhidos } = usePool();
  const mapa = escolhidos.length === 1 ? escolhidos[0]! : '';
  const opcoes = mapa
    ? (mapas.get(mapa) ?? []).map((b) => ({ valor: b, nome: bombCurto(b) }))
    : [...mapas].flatMap(([m, bombs]) => bombs.map((b) => ({ valor: `${m}|${b}`, nome: `${m} / ${bombCurto(b)}` })));
  const extra: FiltroExtra = {
    id: 'bomb',
    rotulo: t(T.bomb),
    valor: bomb,
    opcoes: [{ valor: '', nome: t(T.todosOsBombs) }, ...opcoes],
    aoMudar: (v) => {
      // sem mapa escolhido, a opção é "Mapa / Bomb": escolhe os dois
      const [m, b] = v.includes('|') ? v.split('|') : [null, v];
      if (m) mudarMapa(m);
      mudarBomb(b ?? '');
    },
  };
  return { bomb, mapa, extra };
}

/** Os filtros de lado, resultado e bomb (no endereço), com as opções que existem nos dados. O de mapas é o de todas as telas. */
export function useFiltrosDeRounds(dados: Dados): { valores: FiltroDeRoundsDaTela; extras: FiltroExtra[]; scrim: ScrimEscolhido | null } {
  const t = useT();
  const [ladoPedido, mudarLado] = useFiltroDaPagina('lado');
  const [resPedido, mudarRes] = useFiltroDaPagina('res');
  const { bomb, extra: extraDoBomb, mapa } = useFiltroDeBomb(dados);
  const [, mudarScrim] = useFiltroDaPagina('sd');
  const { busca } = useEndereco();
  const scrim = useMemo(() => scrimDoEndereco(dados, busca), [dados, busca]);
  const lado = ladoDaTela(ladoPedido);
  const res = resultadoDaTela(resPedido);
  const extras: FiltroExtra[] = [
    {
      id: 'lado',
      rotulo: t(T.lado),
      valor: lado,
      opcoes: [
        { valor: '', nome: t(T.osDoisLados) },
        { valor: 'atk', nome: t(I.ataque) },
        { valor: 'def', nome: t(I.defesa) },
      ],
      aoMudar: mudarLado,
    },
    {
      id: 'res',
      rotulo: t(T.resultado),
      valor: res,
      opcoes: [
        { valor: '', nome: t(T.qualquerResultado) },
        { valor: 'W', nome: t(T.vitoria) },
        { valor: 'L', nome: t(T.derrota) },
      ],
      aoMudar: mudarRes,
    },
    extraDoBomb,
  ];
  // o scrim escolhido aparece como mais um filtro, para dar para tirar
  if (scrim) {
    extras.unshift({
      id: 'sd',
      rotulo: t(T.scrim),
      valor: scrim.dia,
      opcoes: [
        { valor: '', nome: t(T.todosOsScrims) },
        { valor: scrim.dia, nome: t(T.scrimEscolhido, { adv: scrim.adversario || '?', dia: scrim.quando }) },
      ],
      aoMudar: mudarScrim,
    });
  }
  return { valores: { mapa, lado, res, bomb }, extras, scrim };
}

/** O período dos rounds da lista, a hora do envio e a troca entre rounds e duelos. */
export function TopoDeRounds({ dados, ativo, indices, conferidaEm }: { dados: Dados; ativo: 'rounds' | 'duels'; indices: readonly number[]; conferidaEm: number | null }) {
  const t = useT();
  const { busca } = useEndereco();
  const { ve } = useVisao();
  const dias = indices.flatMap((i) => {
    const { dia } = dados.rounds[i]!;
    return dia === null ? [] : [dia];
  });
  return (
    <Cabeca
      titulo={t(ativo === 'rounds' ? T.titulo : T.duelos)}
      sub={
        <>
          {dias.length > 0 && t(I.periodo, { inicio: formatarDia(Math.min(...dias)), fim: formatarDia(Math.max(...dias)) })} <Selo conferidaEm={conferidaEm} />
        </>
      }
      lado={
        ve('rounds') &&
        ve('duelos') && (
          <div className="seg troca" role="group" aria-label={t(T.visao)}>
            <Link para={CAMINHOS.rounds + busca} aria-current={ativo === 'rounds' ? 'page' : undefined}>
              {t(T.titulo)}
            </Link>
            <Link para={CAMINHOS.duelos + busca} aria-current={ativo === 'duels' ? 'page' : undefined}>
              {t(T.duelos)}
            </Link>
          </div>
        )
      }
    />
  );
}

export function BarraDeFiltros({ dados, extras, principais }: { dados: Dados; extras: readonly FiltroExtra[]; principais?: readonly string[] }) {
  const { filtros } = useFiltrosComuns();
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, paraAsContas(filtros)), [dados, filtros]);
  return (
    <div className="barra-f">
      <Filtros adversarios={adversarios} extras={extras} {...(principais && { principais })} />
    </div>
  );
}

/** Nada com estes filtros. O botão tira todos de uma vez (os da tela e os de sempre). */
export function SemNada({ titulo }: { titulo: string }) {
  const t = useT();
  const { caminho } = useEndereco();
  // um endereço sem busca nenhuma: todos os filtros voltam ao padrão
  return <Vazio titulo={titulo} acao={<Botao onClick={() => navegar(caminho, { trocar: true })}>{t(F.limpar)}</Botao>} />;
}

export function LinkDaTabela() {
  const t = useT();
  const { busca } = useEndereco();
  const { ve } = useVisao();
  if (!ve('tabela')) return null;
  return (
    <p className="pe-tabela">
      <Link className="link" para={CAMINHOS.tabelaDeRounds + busca}>
        {t(T.tabelaCompleta)}
        <IconeSeta />
      </Link>
    </p>
  );
}
