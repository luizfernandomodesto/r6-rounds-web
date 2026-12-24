import { formatarRelogio } from '../../../../shared/painel/src/index.ts';
import { Dobra } from '../../componentes/Dobra';
import { IconeRelogio } from '../../componentes/Icones';
import { useT } from '../../nucleo/lingua';
import { jogadores as T } from '../../textos/jogadores';
import type { ContasDoJogador } from './contas';

/** Em que hora do round ele mata e morre: barras por faixa de 30 s e uma para depois do plant. */
export function Relogio({ contas }: { contas: ContasDoJogador }) {
  const t = useT();
  const { painel, meu } = contas.relogio;
  const faixas = [
    ...painel.faixas.map((f, i) => ({ rotulo: formatarRelogio(f.de), curto: formatarRelogio(f.de), ...meu.porFaixa[i]! })),
    { rotulo: t(T.depoisDoPlant), curto: 'P', ...meu.depoisDoPlant },
  ];
  const maior = Math.max(1, ...faixas.map((f) => Math.max(f.kills, f.mortes)));
  const maiorMorte = Math.max(1, ...faixas.map((f) => f.mortes));
  const temHora = faixas.some((f) => f.kills + f.mortes > 0);
  const media = meu.relogioDasKills.media;
  return (
    <Dobra classe="g-relogio" titulo={t(T.tempoDeRound)} icone={<IconeRelogio />} resumo={media === null ? t(T.semRelogio) : t(T.killMediaEm, { hora: formatarRelogio(media) })}>
      {!temHora ? (
        <p className="sem-grafico">{t(T.semRelogio)}</p>
      ) : (
        <>
          <p className="nota sub">{t(T.killsEMortesNoRelogio)}</p>
          <ul className="minis duas">
            <li>
              <span>{t(T.killMedia)}</span>
              <b>{formatarRelogio(media)}</b>
              <small>{t(T.noRelogio)}</small>
            </li>
            <li>
              <span>{t(T.morteMedia)}</span>
              <b>{formatarRelogio(meu.relogioDasMortes.media)}</b>
              <small>{t(T.noRelogio)}</small>
            </li>
          </ul>
          <ol className="colunas" style={{ '--baixo': `${Math.ceil((92 * maiorMorte) / maior) + 2}px` } as React.CSSProperties}>
            {faixas.map((f) => (
              <li key={f.curto} title={t(T.faixa, { hora: f.rotulo, k: f.kills, m: f.mortes })}>
                <span className="so-leitor">{t(T.faixa, { hora: f.rotulo, k: f.kills, m: f.mortes })}</span>
                <span className="cima" aria-hidden="true">
                  <i style={{ height: `${((f.kills / maior) * 100).toFixed(0)}%` }} />
                </span>
                <span className="baixo" aria-hidden="true">
                  <i style={{ height: `${((f.mortes / maiorMorte) * 100).toFixed(0)}%` }} />
                </span>
                <em aria-hidden="true">{f.curto}</em>
              </li>
            ))}
          </ol>
          <p className="legenda">
            <span className="k">{t(T.kills)}</span>
            <span className="m">{t(T.mortes)}</span>
            <span className="nota">{t(T.legendaDoPlant)}</span>
          </p>
          <p className="nota">{t(T.deRoundsComRelogio, { n: painel.roundsComHora })}</p>
        </>
      )}
    </Dobra>
  );
}
