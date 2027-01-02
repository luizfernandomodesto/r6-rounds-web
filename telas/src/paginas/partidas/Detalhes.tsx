/** O veto e os números dos times e dos jogadores de uma partida oficial. Número que a fonte não tem aparece como "sem dado", e nunca como zero. */
import type { JogadorDaPartida, NumerosDoTime, PassoDoVeto } from '../../../../shared/partidas.ts';
import { useT } from '../../nucleo/lingua';
import { partidas as T } from '../../textos/partidas';

const ACAO = { removeu: T.removeu, escolheu: T.escolheu, restou: T.restou } as const;

export function Veto({ veto, times }: { veto: readonly PassoDoVeto[]; times: readonly [string, string] }) {
  const t = useT();
  return (
    <section>
      <h3>{t(T.veto)}</h3>
      {veto.length === 0 ? (
        <p className="nota">{t(T.semDado)}</p>
      ) : (
        <ol className="po-veto">
          {veto.map((v) => (
            <li key={v.passo} className={v.acao}>
              <small>{t(ACAO[v.acao])}</small>
              <strong>{v.mapa}</strong>
              <span>{v.time === null ? '' : times[v.time - 1]}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export const SEM = '–';
const porcento = (n: number | null): string => (n === null ? SEM : `${Math.round(n)}%`);

export function NumerosDosTimes({ numeros, times }: { numeros: readonly NumerosDoTime[]; times: readonly [string, string] }) {
  const t = useT();
  return (
    <section>
      <h3>{t(T.numerosDosTimes)}</h3>
      {numeros.length === 0 ? (
        <p className="nota">{t(T.semDado)}</p>
      ) : (
        <div className="rolagem">
          <table className="mapas po-times">
            <thead>
              <tr>
                <th scope="col">{t(T.time)}</th>
                <th scope="col">{t(T.plants)}</th>
                <th scope="col">{t(T.retake)}</th>
                <th scope="col">{t(T.com5v4)}</th>
                <th scope="col">{t(T.com4v5)}</th>
              </tr>
            </thead>
            <tbody>
              {numeros.map((n) => (
                <tr key={n.time}>
                  <th scope="row">{times[n.time - 1]}</th>
                  <td>{porcento(n.plants)}</td>
                  <td>{porcento(n.retake)}</td>
                  <td>{porcento(n.com5v4)}</td>
                  <td>{porcento(n.com4v5)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function Jogadores({ time, jogadores }: { time: string; jogadores: readonly JogadorDaPartida[] }) {
  const t = useT();
  const num = (n: number | null, casas = 0): string => (n === null ? SEM : n.toFixed(casas));
  const par = (a: number | null, b: number | null): string => (a === null || b === null ? SEM : `${a}-${b}`);
  return (
    <div className="rolagem">
      <table className="mapas po-jogadores">
        <caption>{time}</caption>
        <thead>
          <tr>
            <th scope="col">{t(T.jogador)}</th>
            <th scope="col">{t(T.rating)}</th>
            <th scope="col">{t(T.kd)}</th>
            <th scope="col">{t(T.opkOpd)}</th>
            <th scope="col">{t(T.clutches)}</th>
            <th scope="col">{t(T.plants)}</th>
            <th scope="col">{t(T.hs)}</th>
            <th scope="col">{t(T.kost)}</th>
            <th scope="col">{t(T.trades)}</th>
            <th scope="col">{t(T.vivo)}</th>
          </tr>
        </thead>
        <tbody>
          {jogadores.map((j, i) => (
            <tr key={i}>
              <th scope="row">{j.apelido}</th>
              <td>
                <b>{num(j.rating, 2)}</b>
              </td>
              <td>{par(j.kills, j.deaths)}</td>
              <td>{par(j.opk, j.opd)}</td>
              <td>{num(j.clutches)}</td>
              <td>{num(j.plants)}</td>
              <td>{porcento(j.hs)}</td>
              <td>{porcento(j.kost)}</td>
              <td>{num(j.trades)}</td>
              <td>{j.vivo === null ? SEM : t(T.segundos, { n: Math.round(j.vivo) })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
