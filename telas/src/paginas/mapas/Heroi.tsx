import { formatarDia, type MapaJogado } from '../../../../shared/painel/src/index.ts';
import { classes } from '../../componentes/classes';
import { Miniatura } from '../../componentes/Miniatura';
import { Par } from '../../componentes/Par';
import { type ItemDaTira, Tira } from '../../componentes/Tira';
import { useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { Grande } from '../inicio/Grande';
import type { ContasDosMapas } from './contas';

const LETRA = { W: I.letraW, L: I.letraL, T: I.letraT } as const;
const NOME = { W: I.vitoria, L: I.derrota, T: I.empate } as const;

/** As fotos em até três fileiras do mesmo tamanho; a que sobra vai para as de cima. */
function emFileiras(mapas: readonly string[]): string[][] {
  const fileiras = mapas.length <= 3 ? 1 : mapas.length <= 8 ? 2 : 3;
  const feitas = (i: number) => Math.ceil((mapas.length * i) / fileiras);
  return Array.from({ length: fileiras }, (_, i) => mapas.slice(feitas(i), feitas(i + 1)));
}

function useItensDaTira(jogos: readonly MapaJogado[]): ItemDaTira[] {
  const t = useT();
  return jogos.map((j) => ({
    chave: j.linha,
    resultado: j.resultado!,
    letra: t(LETRA[j.resultado!]),
    descricao: [j.mapa, j.adversario && `vs ${j.adversario}`, formatarDia(j.dia), t(NOME[j.resultado!])].filter(Boolean).join(', '),
  }));
}

/** A resposta principal da tela: a foto e o nome do mapa (ou dos mapas juntos), o winrate, V/E/D e os últimos scrims. */
export function Heroi({ contas, nome, um }: { contas: ContasDosMapas; nome: string; um: boolean }) {
  const t = useT();
  const { mapas, resumo, tira } = contas;
  const itens = useItensDaTira(tira);
  const titulo = itens.length === 1 ? t(I.ultimo) : t(I.ultimos, { n: itens.length });
  const fotos = mapas.map((m) => m.mapa).sort((a, b) => a.localeCompare(b));
  return (
    <section className="principal g-mhero" aria-label={nome}>
      <div className={classes('capa', !um && 'de-varios')}>
        {um ? (
          <Miniatura mapa={nome} tamanho="grande" />
        ) : (
          <div className="mosaico">
            {emFileiras(fotos).map((fileira) => (
              <div key={fileira.join()}>
                {fileira.map((m) => (
                  <Miniatura key={m} mapa={m} tamanho="grande" />
                ))}
              </div>
            ))}
          </div>
        )}
        <h2>{nome}</h2>
      </div>
      <div className="m-num">
        <b>
          <Grande valor={resumo.winrate} />
        </b>
        <span>
          {t(I.winrate)}
          <br />
          {resumo.scrims === 1 ? t(I.umScrim) : t(I.scrims, { n: resumo.scrims })}
        </span>
      </div>
      <ul className="wdl">
        <li className="w">
          <b>{resumo.vitorias}</b>
          <span>{t(I.vitorias)}</span>
        </li>
        <li className="d">
          <b>{resumo.empates}</b>
          <span>{t(I.empates)}</span>
        </li>
        <li className="l">
          <b>{resumo.derrotas}</b>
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
                  <span className="m-adv">
                    {j.adversario ? `vs ${j.adversario}` : t(I.semAdversario)}
                    {!um && <small>{j.mapa}</small>}
                  </span>
                  <span className="m-dia">{formatarDia(j.dia)}</span>
                  <b>
                    <Par ganhos={(j.atk?.nos ?? 0) + (j.def?.nos ?? 0)} perdidos={(j.atk?.eles ?? 0) + (j.def?.eles ?? 0)} placar />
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
