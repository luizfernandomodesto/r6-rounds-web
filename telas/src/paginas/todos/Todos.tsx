/** Maps com todos os mapas, ou com vários marcados: a tendência do time juntando todos eles. */
import type { ReactNode } from 'react';
import { Vazio } from '../../componentes/Estados';
import { Grade, type Molde } from '../../componentes/Grade';
import { useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { Rodape } from '../comuns/Atualizado';
import type { contasDoInicio } from '../inicio/contas';
import type { PaginaDeDados } from '../inicio/Inicio';
import { useLinhaDosNaoContados } from '../inicio/naoContados';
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

export function VariosMapas({ dados, conferidaEm, contas, limpar }: PaginaDeDados & { contas: ReturnType<typeof contasDoInicio>; limpar: ReactNode }) {
  const t = useT();
  const naoContados = useLinhaDosNaoContados(contas);
  return (
    <>
      {contas.totais.total === 0 ? (
        <Vazio titulo={t(I.semNada)} acao={limpar} />
      ) : (
        <Grade
          className="g-geral"
          molde={MOLDE}
          quadros={[
            ['h', 'geral.winrate', <Heroi contas={contas} />],
            ['k', 'geral.numeros', <Numeros contas={contas} />],
            ['g', 'geral.tempo', <NoTempo contas={contas} />],
            ['r', 'geral.ranking', <Ranking contas={contas} />],
            ['d', 'geral.duelos', <PorDuelo porDuelo={contas.porDuelo} comMapas />],
            ['j', 'geral.jogadores', <Jogadores contas={contas} />],
          ]}
        />
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} linhas={naoContados} />
    </>
  );
}
