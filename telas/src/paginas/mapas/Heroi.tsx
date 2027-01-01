import { type Dados, formatarDia, type MapaJogado } from '../../../../shared/painel/src/index.ts';
import { Anel } from '../../componentes/Anel';
import { classes } from '../../componentes/classes';
import { IconeChevron } from '../../componentes/Icones';
import { LogoDoTime } from '../../componentes/LogoDoTime';
import { Miniatura } from '../../componentes/Miniatura';
import { Par } from '../../componentes/Par';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useTeamDisplayName } from '../../nucleo/logos';
import { Link, useEndereco } from '../../nucleo/rota';
import { enderecoDoScrim } from '../../nucleo/scrim';
import { inicio as I } from '../../textos/inicio';
import { vods as V } from '../../textos/vods';
import { Grande } from '../inicio/Grande';
import { enderecoDosScrims } from '../vods/vods';
import type { ContasDosMapas } from './contas';

const LETRA = { W: I.letraW, L: I.letraL, T: I.letraT } as const;
const NOME = { W: I.vitoria, L: I.derrota, T: I.empate } as const;

/** As fotos em até três fileiras do mesmo tamanho; a que sobra vai para as de cima. */
function emFileiras(mapas: readonly string[]): string[][] {
  const fileiras = mapas.length <= 3 ? 1 : mapas.length <= 8 ? 2 : 3;
  const feitas = (i: number) => Math.ceil((mapas.length * i) / fileiras);
  return Array.from({ length: fileiras }, (_, i) => mapas.slice(feitas(i), feitas(i + 1)));
}

/** Um scrim da lista: a linha toda abre os rounds dele. Sem dia ou sem mapa não há como achar os rounds, e ela fica sem link. */
function Scrim({ jogo, para, comMapa }: { jogo: MapaJogado; para: string | null; comMapa: boolean }) {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  const { atk, def, resultado } = jogo;
  const linha = (
    <>
      <span className={`t t-${resultado}`}>
        <span className="so-leitor">{t(NOME[resultado!])}</span>
        <span aria-hidden="true">{t(LETRA[resultado!])}</span>
      </span>
      <span className="m-logo">
        <LogoDoTime time={jogo.adversario} />
      </span>
      <span className="m-adv">
        <span>{jogo.adversario ? `vs ${nomeDe(jogo.adversario)}` : t(I.semAdversario)}</span>
        {comMapa && <small>{jogo.mapa}</small>}
      </span>
      <span className="m-dia">{formatarDia(jogo.dia)}</span>
      <b>
        <Par ganhos={(atk?.nos ?? 0) + (def?.nos ?? 0)} perdidos={(atk?.eles ?? 0) + (def?.eles ?? 0)} placar />
      </b>
    </>
  );
  return para ? (
    <Link className="m-scrim" para={para} title={t(V.verRounds)}>
      {linha}
    </Link>
  ) : (
    <span className="m-scrim">{linha}</span>
  );
}

const RESULTADOS = [
  { cor: 'w', n: 'vitorias', resultado: 'W' },
  { cor: 'd', n: 'empates', resultado: 'T' },
  { cor: 'l', n: 'derrotas', resultado: 'L' },
] as const;

/** Vitórias, empates ou derrotas: o quadradinho abre a VODs só com esses scrims. Zero não tem o que abrir. */
function Resultado({ n, nome, para }: { n: number; nome: string; para: string }) {
  const t = useT();
  const conteudo = (
    <>
      <b>{n}</b>
      <span>{nome}</span>
    </>
  );
  return n > 0 ? (
    <Link className="m-res" para={para} title={t(V.vodsDestes)}>
      {conteudo}
      <IconeChevron />
    </Link>
  ) : (
    <span className="m-res">{conteudo}</span>
  );
}

/** A resposta principal da tela: a foto e o nome do mapa (ou dos mapas juntos), o winrate, V/E/D e os últimos scrims. */
export function Heroi({ dados, contas, nome, mapa, um }: { dados: Dados; contas: ContasDosMapas; nome: string; mapa: string; um: boolean }) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const { mapas, resumo, tira } = contas;
  const scrims = resumo.scrims === 1 ? t(I.umScrim) : t(I.scrims, { n: resumo.scrims });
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
      <div className="m-geral">
        <div>
          <Anel raio={86} espessura={16} partes={RESULTADOS.map(({ cor, n }) => ({ cor, v: resumo[n] }))} rotulo={`${t(I.winrate)}: ${porCento(resumo.winrate, 0, lingua)}, ${scrims}`}>
            <span>{t(I.winrate)}</span>
            <b>
              <Grande valor={resumo.winrate} />
            </b>
            <span>{scrims}</span>
          </Anel>
          <ul className="m-wdl">
            {RESULTADOS.map(({ cor, n, resultado }) => (
              <li key={cor} className={cor}>
                <Resultado n={resumo[n]} nome={t(I[n])} para={enderecoDosScrims(dados, busca, mapa ? mapa.split(',') : [], resultado)} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      {tira.length > 0 && (
        <div className="m-ult">
          <h3>{tira.length === 1 ? t(I.ultimo) : t(I.ultimos, { n: tira.length })}</h3>
          <ol>
            {[...tira].reverse().map((j) => (
              <li key={j.linha}>
                <Scrim jogo={j} para={enderecoDoScrim(dados, busca, j)} comMapa={!um} />
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
