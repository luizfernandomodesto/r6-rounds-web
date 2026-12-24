import { useMemo } from 'react';
import type { Remessa } from '../../../../shared/contrato';
import { adversariosDoPeriodo, type Dados, formatarDia } from '../../../../shared/painel/src/index.ts';
import { Cabeca } from '../../componentes/Cabeca';
import { Filtros } from '../../componentes/Filtros';
import { paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { comum as C } from '../../textos/comum';
import { inicio as I } from '../../textos/inicio';
import { EnvioParado, Rodape, Selo } from '../comuns/Atualizado';
import { contasDoInicio } from './contas';
import { useLinhaDosNaoContados } from './naoContados';
import { NoTempo } from './NoTempo';
import { TabelasDeMapas } from './TabelasDeMapas';
import { Lados, Total } from './Totais';
import { Vods } from './Vods';

export interface PaginaDeDados {
  dados: Dados;
  tabelas: Remessa['tabelas'];
  conferidaEm: number | null;
}

/** A primeira tela é a Homepage da planilha: os totais, a busca de VODs, as tabelas por mapa e o winrate no tempo. */
export function Inicio({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { filtros, limpar } = useFiltrosComuns();
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const contas = useMemo(() => contasDoInicio(dados, filtro), [dados, filtro]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);
  const { periodo, totais } = contas;
  const naoContados = useLinhaDosNaoContados(contas);
  const comNumeros = totais.total > 0;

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
            <Total contas={contas} />
            <Lados contas={contas} />
            <NoTempo contas={contas} />
          </>
        )}
        <Vods dados={dados} filtros={filtros} limparFiltros={limpar} />
        {comNumeros && <TabelasDeMapas contas={contas} />}
      </div>
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={naoContados} />
    </>
  );
}
