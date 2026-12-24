/** "Overview", dentro de Maps: a tendência do time juntando todos os mapas. */
import { useMemo } from 'react';
import { adversariosDoPeriodo, formatarDia } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Vazio } from '../../componentes/Estados';
import { Filtros } from '../../componentes/Filtros';
import { Grade, type Molde } from '../../componentes/Grade';
import { paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { mapas as M } from '../../textos/mapas';
import { EnvioParado, Rodape, Selo } from '../comuns/Atualizado';
import { contasDoInicio } from '../inicio/contas';
import type { PaginaDeDados } from '../inicio/Inicio';
import { useLinhaDosNaoContados } from '../inicio/naoContados';
import { SeletorDeMapa } from '../mapas/SeletorDeMapa';
import { Heroi } from './Heroi';
import { Jogadores } from './Jogadores';
import { Numeros } from './Numeros';
import { PorDuelo } from './PorDuelo';
import { Ranking } from './Ranking';
import { NoTempo } from './NoTempo';

const MOLDE: Molde = {
  larga: 'hhhhkkkkkkkk/hhhhgggggggg/rrrrrdddjjjj',
  media: 'hhhhhhhhhhhh/kkkkkkkkkkkk/gggggggggggg/rrrrrrrrrrrr/dddddddddddd/jjjjjjjjjjjj',
};

export function TodosOsMapas({ dados, conferidaEm }: PaginaDeDados) {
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
        titulo={t(M.titulo)}
        sub={
          <>
            {periodo && t(I.periodo, { inicio: formatarDia(periodo.inicio), fim: formatarDia(periodo.fim) })} <Selo conferidaEm={conferidaEm} />
          </>
        }
        lado={<Filtros adversarios={adversarios} />}
      />
      <EnvioParado conferidaEm={conferidaEm} />
      <SeletorDeMapa mapa={null} />
      {totais.total === 0 ? (
        <Vazio titulo={t(I.semNada)} acao={<Botao onClick={limpar}>{t(F.limpar)}</Botao>} />
      ) : (
        <Grade
          className="g-geral"
          molde={MOLDE}
          quadros={[
            ['h', 'geral.winrate', <Heroi contas={contas} />],
            ['k', 'geral.numeros', <Numeros contas={contas} />],
            ['g', 'geral.tempo', <NoTempo contas={contas} />],
            ['r', 'geral.ranking', <Ranking contas={contas} />],
            ['d', 'geral.duelos', <PorDuelo contas={contas} />],
            ['j', 'geral.jogadores', <Jogadores contas={contas} />],
          ]}
        />
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={naoContados} />
    </>
  );
}
