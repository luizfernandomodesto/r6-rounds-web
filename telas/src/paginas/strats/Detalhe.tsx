import { useMemo, useState } from 'react';
import type { Dados, FiltroBase } from '../../../../shared/painel/src/index.ts';
import { formatarDia } from '../../../../shared/painel/src/index.ts';
import { TabelaDeNumeros } from '../../componentes/TabelaDeNumeros';
import { soComuns } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { rounds as R } from '../../textos/rounds';
import { strats as T } from '../../textos/strats';
import { enderecoDoRound } from '../rounds/contas';
import { Res, Ver } from '../rounds/Linhas';
import { roundsDaStrat, type Strat } from './contas';

const ANTES = 6;

/** Dentro de uma strat: os números de cada jogador nela e os rounds em que foi feita, com o vídeo. */
export function DetalheDaStrat({ dados, filtro, strat }: { dados: Dados; filtro: FiltroBase; strat: Strat }) {
  const t = useT();
  const { busca } = useEndereco();
  const [tudo, setTudo] = useState(false);
  const rounds = useMemo(() => roundsDaStrat(dados, filtro, strat), [dados, filtro, strat]);
  return (
    <div className="strat-dentro">
      <section>
        <h3>{t(T.jogadores)}</h3>
        <TabelaDeNumeros jogadores={strat.jogadores} geral={strat.geral} />
      </section>
      <section>
        <h3>{t(T.rounds)}</h3>
        <ol className="strat-rounds">
          {rounds.slice(0, tudo ? undefined : ANTES).map((i) => {
            const r = dados.rounds[i]!;
            const n = r.numero ?? '?';
            const dia = formatarDia(r.dia);
            return (
              <li key={i}>
                <Res resultado={r.resultado} />
                <Link para={enderecoDoRound(soComuns(busca), r)} aria-label={t(R.abrirRound, { mapa: r.mapa, n, dia })}>
                  {t(R.roundCurto, { n })}
                </Link>
                <span className="s-dia">{dia}</span>
                <span className="s-adv">{r.adversario && t(R.contra, { nome: r.adversario })}</span>
                <Ver url={r.url} rotulo={t(R.assistirDeNovo, { mapa: r.mapa, n, dia })} />
              </li>
            );
          })}
        </ol>
        {!tudo && rounds.length > ANTES && (
          <button type="button" className="link" onClick={() => setTudo(true)}>
            {t(T.maisRounds, { n: rounds.length })}
          </button>
        )}
      </section>
    </div>
  );
}
