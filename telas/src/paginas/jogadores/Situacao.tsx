import { Dobra } from '../../componentes/Dobra';
import { IconeEscudo } from '../../componentes/Icones';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useVeAvisos } from '../../nucleo/sessao';
import { jogadores as T } from '../../textos/jogadores';
import { type ContasDoJogador, parteDe } from './contas';

const PARTES = [
  ['v', 'vantagem', T.vantagem],
  ['e', 'igual', T.igualdade],
  ['d', 'desvantagem', T.desvantagem],
] as const;

/** Com quantos vivos de cada lado saíram as kills e as mortes dele. */
export function Situacao({ contas }: { contas: ContasDoJogador }) {
  const t = useT();
  const { lingua } = useLingua();
  const veAvisos = useVeAvisos();
  const { meu, painel } = contas.situacao;
  const kills = PARTES.reduce((s, [, k]) => s + meu[k].kills, 0);
  const mortes = PARTES.reduce((s, [, k]) => s + meu[k].mortes, 0);
  const tem = kills + mortes > 0;
  const fora = painel.cobertura.rounds - painel.cobertura.usados;
  const barra = (rotulo: string, total: number, campo: 'kills' | 'mortes') => (
    <div className="sit-linha">
      <span>
        {rotulo}
        <b>{total}</b>
      </span>
      <span className="sit-barra" aria-hidden="true">
        {PARTES.map(([c, k]) => (
          <i key={c} className={c} style={{ flex: meu[k][campo] || 0.001 }} />
        ))}
      </span>
    </div>
  );
  return (
    <Dobra
      classe="g-sit"
      titulo={t(T.situacaoDoRound)}
      icone={<IconeEscudo />}
      resumo={tem ? t(T.comVantagem, { p: porCento(parteDe(meu.vantagem.kills, kills), 0, lingua) }) : t(T.semRelogio)}
    >
      {!tem ? (
        <p className="sem-grafico">{t(T.semRelogio)}</p>
      ) : (
        <>
          <p className="nota sub">{t(T.vivosAntes)}</p>
          {barra(t(T.kills), kills, 'kills')}
          {barra(t(T.mortes), mortes, 'mortes')}
          <ul className="sit-tres">
            {PARTES.map(([c, k, nome]) => (
              <li key={c} className={c}>
                <span>{t(nome)}</span>
                <b>{porCento(parteDe(meu[k].kills, kills), 0, lingua)}</b>
                <small>{t(T.dasKills)}</small>
                <small>{t(T.killsEMortes, { k: meu[k].kills, m: meu[k].mortes })}</small>
              </li>
            ))}
          </ul>
          <p className="nota">{t(T.deRoundsComRelogio, { n: painel.cobertura.usados })}</p>
          {veAvisos && fora > 0 && <p className="nota">{t(T.roundsDeFora, { n: fora })}</p>}
        </>
      )}
    </Dobra>
  );
}
