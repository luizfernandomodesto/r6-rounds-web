import type { Banido, BansNoMapa } from '../../../../shared/painel/src/analises/index.ts';
import { Trilho } from '../../componentes/Barras';
import { Dobra } from '../../componentes/Dobra';
import { IconeCadeado } from '../../componentes/Icones';
import { Operador } from '../../componentes/Operador';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { vods as V } from '../../textos/vods';
import type { ContasDoMapa } from './contas';

/** Todo operador banido pelo menos uma vez, do mais para o menos banido: a barra e a porcentagem dos scrims. */
function Lista({ titulo, lista, total, lado, dos }: { titulo: string; lista: readonly Banido[]; total: number; lado: 'atk' | 'def'; dos: 'atk' | 'def' }) {
  const t = useT();
  const { lingua } = useLingua();
  return (
    <div className="ban-lista">
      <h4>{titulo}</h4>
      {lista.length === 0 ? (
        <p className="nota">{t(V.semBan)}</p>
      ) : (
        <ul>
          {lista.map((b) => (
            <li key={b.operador} title={t(T.nVezes, { op: b.operador.toUpperCase(), n: b.vezes, total })}>
              <Operador operador={b.operador} lado={dos} />
              <Trilho valor={b.vezes / total} cor={lado} />
              <b>{porCento(b.vezes / total, 0, lingua)}</b>
              <small>
                {b.vezes}/{total}
              </small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Coluna({ lado, bans }: { lado: 'atk' | 'def'; bans: BansNoMapa }) {
  const t = useT();
  // no ataque o time bane defensores e o adversário bane atacantes; na defesa é o contrário
  const contra = lado === 'atk' ? 'def' : 'atk';
  return (
    <section className={`ban-coluna ${lado}`}>
      <h3>{t(lado === 'atk' ? I.ataque : I.defesa)}</h3>
      {bans.mapas === 0 ? (
        <p className="nota">{t(T.semBans)}</p>
      ) : (
        <>
          <Lista titulo={t(V.bansDoTimeCurto)} lista={bans.nossos} total={bans.mapas} lado={lado} dos={contra} />
          <Lista titulo={t(V.bansDoAdversarioCurto)} lista={bans.deles} total={bans.mapas} lado={lado} dos={lado} />
        </>
      )}
    </section>
  );
}

/** Os bans dos scrims do mapa, em duas colunas: a metade no ataque e a metade na defesa. */
export function Bans({ contas }: { contas: ContasDoMapa }) {
  const t = useT();
  const { bans } = contas;
  return (
    <Dobra classe="g-bans" titulo={t(T.bans)} resumo={`${t(I.ataque)} / ${t(I.defesa)}`} icone={<IconeCadeado />}>
      <div className="ban-colunas">
        <Coluna lado="atk" bans={bans.atk} />
        <Coluna lado="def" bans={bans.def} />
      </div>
    </Dobra>
  );
}
