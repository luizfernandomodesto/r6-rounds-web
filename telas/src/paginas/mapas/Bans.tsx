import { type MouseEvent, useId, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Banido, BansNoMapa } from '../../../../shared/painel/src/analises/index.ts';
import { Trilho } from '../../componentes/Barras';
import { Botao } from '../../componentes/Botao';
import { Dobra } from '../../componentes/Dobra';
import { IconeCadeado } from '../../componentes/Icones';
import { Operador } from '../../componentes/Operador';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { vods as V } from '../../textos/vods';
import type { ContasDosMapas } from './contas';

const NO_TOPO = 5;

interface PropsDaLista {
  titulo: string;
  lista: readonly Banido[];
  total: number;
  lado: 'atk' | 'def';
  dos: 'atk' | 'def';
  tudo: boolean;
}

/** Do mais para o menos banido: a barra e a porcentagem dos scrims. */
function Lista({ titulo, lista, total, lado, dos, tudo }: PropsDaLista) {
  const t = useT();
  const { lingua } = useLingua();
  return (
    <div className="ban-lista">
      <h4>{titulo}</h4>
      {lista.length === 0 ? (
        <p className="nota">{t(V.semBan)}</p>
      ) : (
        <ul>
          {lista.slice(0, tudo ? undefined : NO_TOPO).map((b) => (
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

function Metade({ lado, bans, tudo }: { lado: 'atk' | 'def'; bans: BansNoMapa; tudo: boolean }) {
  const t = useT();
  // no ataque o time bane defensores e o adversário bane atacantes; na defesa é o contrário
  const contra = lado === 'atk' ? 'def' : 'atk';
  return (
    <section className={`ban-coluna ${lado}`}>
      <h3>{t(lado === 'atk' ? I.ataque : I.defesa)}</h3>
      {bans.mapas === 0 ? (
        <p className="nota">{t(T.semBans)}</p>
      ) : (
        <div className="ban-listas">
          <Lista titulo={t(V.bansDoTimeCurto)} lista={bans.nossos} total={bans.mapas} lado={lado} dos={contra} tudo={tudo} />
          <Lista titulo={t(V.bansDoAdversarioCurto)} lista={bans.deles} total={bans.mapas} lado={lado} dos={lado} tudo={tudo} />
        </div>
      )}
    </section>
  );
}

/** Os bans dos scrims dos mapas da tela: ataque à esquerda e defesa à direita, em cada um os nossos em cima e os deles embaixo. O top 5 de cada, e todos a um toque. */
export function Bans({ contas }: { contas: ContasDosMapas }) {
  const t = useT();
  const { bans } = contas;
  const id = useId();
  const [tudo, setTudo] = useState(false);
  // o botão fica no fim da lista: ao fechar, a tela vai com ele; senão a pessoa cairia lá embaixo, em outro quadro
  const abreOuFecha = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    flushSync(() => setTudo(!tudo));
    if (tudo) currentTarget.scrollIntoView({ block: 'center' });
  };
  const temMais = [bans.atk, bans.def].some((b) => Math.max(b.nossos.length, b.deles.length) > NO_TOPO);
  return (
    <Dobra classe="g-bans" titulo={t(T.bans)} resumo={`${t(I.ataque)} / ${t(I.defesa)}`} icone={<IconeCadeado />}>
      <div className="ban-colunas" id={id}>
        <Metade lado="atk" bans={bans.atk} tudo={tudo} />
        <Metade lado="def" bans={bans.def} tudo={tudo} />
      </div>
      {temMais && (
        <Botao className="ban-todos" aria-expanded={tudo} aria-controls={id} onClick={abreOuFecha}>
          {tudo ? t(T.soOsPrimeiros, { n: NO_TOPO }) : t(T.todosOsBans)}
        </Botao>
      )}
    </Dobra>
  );
}
