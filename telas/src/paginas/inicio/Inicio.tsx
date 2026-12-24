import { useEffect, useMemo, useState } from 'react';
import type { Remessa } from '../../../../shared/contrato';
import type { Quadrado } from '../../../../shared/visao';
import { adversariosDoPeriodo, type Dados, formatarDia } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Vazio } from '../../componentes/Estados';
import { Filtros } from '../../componentes/Filtros';
import { Grade, type Molde } from '../../componentes/Grade';
import { paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { useVisao } from '../../nucleo/visao';
import { comum as C } from '../../textos/comum';
import { filtros as F } from '../../textos/filtros';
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

const MOLDE: Molde = {
  larga: 'mmmmmmmlllll/vvvvvvvvvvvv/tttttttooooo',
  media: 'mmmmmmllllll/vvvvvvvvvvvv/ttttttoooooo',
};

const PARTES: readonly (readonly [id: string, nome: Texto, quadrado: Quadrado])[] = [
  ['map-winrate', T.mapWinrate, 'inicio.mapas'],
  ['side-winrate', T.sideWinrate, 'inicio.lados'],
  ['vods', V.titulo, 'inicio.vods'],
  ['over-time', T.noTempo, 'inicio.tempo'],
  ['opens', T.opensCurto, 'inicio.opens'],
];

/** No celular a Home é comprida: os atalhos levam direto a cada parte. */
function Atalhos({ aoIr }: { aoIr: (id: string) => void }) {
  const t = useT();
  const { ve } = useVisao();
  const partes = PARTES.filter(([, , quadrado]) => ve(quadrado));
  if (partes.length < 2) return null;
  return (
    <nav className="atalhos so-cel" aria-label={t(T.atalhos)}>
      {partes.map(([id, nome]) => (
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
  const { ve } = useVisao();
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
      <Grade
        className="g-home"
        molde={MOLDE}
        antes={comNumeros && <Atalhos aoIr={ir} />}
        quadros={[
          ['m', 'inicio.mapas', comNumeros && <MapWinrate contas={contas} />],
          ['l', 'inicio.lados', comNumeros && <SideWinrate contas={contas} />],
          ['v', 'inicio.vods', <Vods dados={dados} filtros={filtros} limparFiltros={limpar} />],
          ['t', 'inicio.tempo', comNumeros && <NoTempo contas={contas} abrirCom={alvo?.id === 'over-time' ? alvo : undefined} />],
          ['o', 'inicio.opens', comNumeros && <Opens contas={contas} abrirCom={alvo?.id === 'opens' ? alvo : undefined} />],
        ]}
      />
      {!comNumeros && !ve('inicio.vods') && <Vazio titulo={t(I.semNada)} acao={<Botao onClick={limpar}>{t(F.limpar)}</Botao>} />}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={naoContados} />
    </>
  );
}
