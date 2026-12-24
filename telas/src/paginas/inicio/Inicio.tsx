import { useEffect, useMemo, useState } from 'react';
import type { Remessa } from '../../../../shared/contrato';
import { adversariosDoPeriodo, type Dados, formatarDia } from '../../../../shared/painel/src/index.ts';
import { Cabeca } from '../../componentes/Cabeca';
import { Filtros } from '../../componentes/Filtros';
import { paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { comum as C } from '../../textos/comum';
import { inicio as I } from '../../textos/inicio';
import { tabelas as T } from '../../textos/tabelas';
import type { Texto } from '../../textos/tipos';
import { vods as V } from '../../textos/vods';
import { EnvioParado, Rodape, Selo } from '../comuns/Atualizado';
import { contasDoInicio } from './contas';
import { MapWinrate } from './MapWinrate';
import { useLinhaDosNaoContados } from './naoContados';
import { NoTempo } from './NoTempo';
import { Opens } from './Opens';
import { SideWinrate } from './SideWinrate';
import { Vods } from './Vods';

export interface PaginaDeDados {
  dados: Dados;
  tabelas: Remessa['tabelas'];
  conferidaEm: number | null;
}

const PARTES: readonly (readonly [id: string, nome: Texto])[] = [
  ['map-winrate', T.mapWinrate],
  ['side-winrate', T.sideWinrate],
  ['vods', V.titulo],
  ['over-time', T.noTempo],
  ['opens', T.opensCurto],
];

/** No celular a Home é comprida: os atalhos levam direto a cada parte. */
function Atalhos({ aoIr }: { aoIr: (id: string) => void }) {
  const t = useT();
  return (
    <nav className="atalhos so-cel" aria-label={t(T.atalhos)}>
      {PARTES.map(([id, nome]) => (
        <button key={id} type="button" onClick={() => aoIr(id)}>
          {t(nome)}
        </button>
      ))}
    </nav>
  );
}

/** A primeira tela é a Homepage da planilha: o winrate por mapa e por lado, a busca de VODs, o winrate no tempo e os opens. */
export function Inicio({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { filtros, limpar } = useFiltrosComuns();
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const contas = useMemo(() => contasDoInicio(dados, filtro), [dados, filtro]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);
  const { periodo, totais } = contas;
  const naoContados = useLinhaDosNaoContados(contas);
  const comNumeros = totais.total > 0;
  // um objeto novo a cada toque: a parte que estava fechada abre, e só depois a tela rola até ela
  const [alvo, setAlvo] = useState<{ id: string } | null>(null);
  const ir = (id: string) => setAlvo({ id });
  useEffect(() => {
    if (alvo) document.getElementById(alvo.id)?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [alvo]);

  return (
    <>
      <Cabeca
        titulo={t(C.inicio)}
        sub={
          <>
            {periodo && t(I.periodo, { inicio: formatarDia(periodo.inicio), fim: formatarDia(periodo.fim) })} <Selo conferidaEm={conferidaEm} />
          </>
        }
        lado={<Filtros adversarios={adversarios} />}
      />
      <EnvioParado conferidaEm={conferidaEm} />
      <div className="g-home">
        {comNumeros && (
          <>
            <Atalhos aoIr={ir} />
            <MapWinrate contas={contas} />
            <SideWinrate contas={contas} />
          </>
        )}
        <Vods dados={dados} filtros={filtros} limparFiltros={limpar} />
        {comNumeros && (
          <>
            <NoTempo contas={contas} abrirCom={alvo?.id === 'over-time' ? alvo : undefined} />
            <Opens contas={contas} abrirCom={alvo?.id === 'opens' ? alvo : undefined} />
          </>
        )}
      </div>
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={naoContados} />
    </>
  );
}
