import { formatarDia } from '../../../../shared/painel/src/index.ts';
import { Miniatura } from '../../componentes/Miniatura';
import { Tira } from '../../componentes/Tira';
import { ENTRE_PLACARES } from '../../nucleo/formatos';
import { useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { Grande } from '../inicio/Grande';
import { useItensDaTira } from '../inicio/Heroi';
import type { ContasDoMapa } from './contas';

const LETRA = { W: I.letraW, L: I.letraL, T: I.letraT } as const;
const NOME = { W: I.vitoria, L: I.derrota, T: I.empate } as const;

/** A resposta principal do mapa: winrate, V/E/D e os últimos scrims. */
export function HeroiDoMapa({ contas }: { contas: ContasDoMapa }) {
  const t = useT();
  const { mapa, linha, tira } = contas;
  const itens = useItensDaTira(tira);
  const titulo = itens.length === 1 ? t(I.ultimo) : t(I.ultimos, { n: itens.length });
  return (
    <section className="principal g-mhero" aria-label={mapa}>
      <div className="capa">
        <Miniatura mapa={mapa} tamanho="grande" />
        <h2>{mapa}</h2>
      </div>
      <div className="m-num">
        <b>
          <Grande valor={linha.winPct} />
        </b>
        <span>
          {t(I.winrate)}
          <br />
          {linha.scrims === 1 ? t(I.umScrim) : t(I.scrims, { n: linha.scrims })}
        </span>
      </div>
      <ul className="wdl">
        <li className="w">
          <b>{linha.wins}</b>
          <span>{t(I.vitorias)}</span>
        </li>
        <li className="d">
          <b>{linha.draws}</b>
          <span>{t(I.empates)}</span>
        </li>
        <li className="l">
          <b>{linha.losses}</b>
          <span>{t(I.derrotas)}</span>
        </li>
      </ul>
      {itens.length > 0 && (
        <>
          <div className="ult10 m-tira">
            <h3>{titulo}</h3>
            <Tira itens={itens} classe="cinco" />
            <p className="eixo" aria-hidden="true">
              <span>{t(I.antigo)}</span>
              <span>{t(I.recente)}</span>
            </p>
          </div>
          <div className="m-ult">
            <h3>{titulo}</h3>
            <ol>
              {[...tira].reverse().map((j) => (
                <li key={j.linha}>
                  <span className={`t t-${j.resultado}`}>
                    <span className="so-leitor">{t(NOME[j.resultado!])}</span>
                    <span aria-hidden="true">{t(LETRA[j.resultado!])}</span>
                  </span>
                  <span className="m-adv">{j.adversario ? `vs ${j.adversario}` : t(I.semAdversario)}</span>
                  <span className="m-dia">{formatarDia(j.dia)}</span>
                  <b>
                    {(j.atk?.nos ?? 0) + (j.def?.nos ?? 0)}
                    {ENTRE_PLACARES}
                    {(j.atk?.eles ?? 0) + (j.def?.eles ?? 0)}
                  </b>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
    </section>
  );
}
