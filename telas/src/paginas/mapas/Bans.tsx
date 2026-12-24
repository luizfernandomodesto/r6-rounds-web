import type { Banido, BansNoMapa } from '../../../../shared/painel/src/analises/index.ts';
import { Dobra } from '../../componentes/Dobra';
import { IconeCadeado } from '../../componentes/Icones';
import { Operador } from '../../componentes/Operador';
import { useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import type { ContasDoMapa } from './contas';

/** Quantos bans aparecem em cada lista. */
const MOSTRAR = 4;

function Lista({ lista, total, lado }: { lista: readonly Banido[]; total: number; lado: 'atk' | 'def' }) {
  const t = useT();
  return (
    <ul className="chips-ban">
      {lista.slice(0, MOSTRAR).map((b) => (
        <li key={b.operador} title={t(T.nVezes, { op: b.operador.toUpperCase(), n: b.vezes, total })}>
          <Operador operador={b.operador} lado={lado} />
          <b>
            {b.vezes}/{total}
          </b>
        </li>
      ))}
    </ul>
  );
}

function Metade({ lado, bans }: { lado: 'atk' | 'def'; bans: BansNoMapa }) {
  const t = useT();
  // no ataque o time bane defensores e o adversário bane atacantes; na defesa é o contrário
  const contra = lado === 'atk' ? 'def' : 'atk';
  return (
    <div className="bans-metade">
      <h3 className={lado}>{t(lado === 'atk' ? T.metadeAtaque : T.metadeDefesa)}</h3>
      {bans.mapas === 0 ? (
        <p className="nota">{t(T.semBans)}</p>
      ) : (
        <>
          <h4>{t(T.banidosPeloTime)}</h4>
          <Lista lista={bans.nossos} total={bans.mapas} lado={contra} />
          <h4>{t(T.banidosPeloAdversario)}</h4>
          <Lista lista={bans.deles} total={bans.mapas} lado={lado} />
        </>
      )}
    </div>
  );
}

/** Os bans mais comuns nos scrims do mapa, em cada metade. */
export function Bans({ contas }: { contas: ContasDoMapa }) {
  const t = useT();
  const { bans } = contas;
  return (
    <Dobra classe="g-bans" titulo={t(T.bans)} resumo={`${t(I.ataque)} / ${t(I.defesa)}`} icone={<IconeCadeado />}>
      <div className="bans">
        <Metade lado="atk" bans={bans.atk} />
        <Metade lado="def" bans={bans.def} />
      </div>
    </Dobra>
  );
}
