import { useMemo } from 'react';
import type { Remessa } from '../../../../shared/contrato';
import { adversariosDoPeriodo, type Dados, formatarDia } from '../../../../shared/painel/src/index.ts';
import { Cabeca } from '../../componentes/Cabeca';
import { Vazio } from '../../componentes/Estados';
import { Botao } from '../../componentes/Botao';
import { Filtros } from '../../componentes/Filtros';
import { paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { inicio as I } from '../../textos/inicio';
import { filtros as F } from '../../textos/filtros';
import { EnvioParado, Rodape, Selo } from '../comuns/Atualizado';
import { Aberturas } from './Aberturas';
import { contasDoInicio } from './contas';
import { Heroi } from './Heroi';
import { Jogadores } from './Jogadores';
import { Numeros } from './Numeros';
import { Ranking } from './Ranking';
import { useLinhaDosNaoContados } from './naoContados';
import { Recentes } from './Recentes';
import { Semanas } from './Semanas';

export interface PaginaDeDados {
  dados: Dados;
  tabelas: Remessa['tabelas'];
  conferidaEm: number | null;
}

/** A primeira tela: como o time está. */
export function Inicio({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { filtros, limpar } = useFiltrosComuns();
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const contas = useMemo(() => contasDoInicio(dados, filtro), [dados, filtro]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);
  const { periodo, totais } = contas;
  const naoContados = useLinhaDosNaoContados(contas);

  return (
    <>
      <Cabeca
        titulo={t(I.titulo)}
        sub={
          <>
            {periodo && t(I.periodo, { inicio: formatarDia(periodo.inicio), fim: formatarDia(periodo.fim) })} <Selo conferidaEm={conferidaEm} />
          </>
        }
        lado={<Filtros adversarios={adversarios} />}
      />
      <EnvioParado conferidaEm={conferidaEm} />
      {totais.total === 0 ? (
        <Vazio titulo={t(I.semNada)} acao={<Botao onClick={limpar}>{t(F.limpar)}</Botao>} />
      ) : (
        <div className="g-home">
          <Heroi contas={contas} />
          <Numeros contas={contas} />
          <Semanas contas={contas} />
          <Ranking contas={contas} />
          <Recentes dados={dados} jogos={contas.recentes} />
          <Jogadores contas={contas} />
          <Aberturas contas={contas} />
        </div>
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={naoContados} />
    </>
  );
}
