import type { ReactNode } from 'react';
import { classes } from '../../componentes/classes';
import { Miniatura } from '../../componentes/Miniatura';
import { nomeDoMapa } from './nomes';

/** Os nove mapas do ano, em três fileiras, para quando nenhum está escolhido. */
const TODOS = [['bank', 'border', 'chalet'], ['clubhouse', 'fortress', 'kafe-dostoyevsky'], ['lair', 'nighthaven-labs', 'villa']] as const;

/** A foto do mapa (ou de todos) no alto do bloco da resposta, com o nome por cima. */
export const Capa = ({ mapa, titulo, sub, logo }: { mapa: string; titulo: string; sub?: string; logo?: ReactNode }) => (
  <div className={classes('capa st-capa', !mapa && 'de-varios')}>
    {mapa ? (
      <Miniatura mapa={nomeDoMapa(mapa)} tamanho="grande" />
    ) : (
      <div className="mosaico">
        {TODOS.map((fileira) => (
          <div key={fileira[0]}>
            {fileira.map((m) => (
              <Miniatura key={m} mapa={nomeDoMapa(m)} tamanho="grande" />
            ))}
          </div>
        ))}
      </div>
    )}
    <div className="st-capa-nome">
      {logo}
      <div>
        <h2>{titulo}</h2>
        {sub && <p>{sub}</p>}
      </div>
    </div>
  </div>
);
