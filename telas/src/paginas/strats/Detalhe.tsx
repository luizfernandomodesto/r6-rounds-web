import { useMemo, useState } from 'react';
import type { Dados, FiltroBase } from '../../../../shared/painel/src/index.ts';
import { formatarDia } from '../../../../shared/painel/src/index.ts';
import { TabelaDeNumeros } from '../../componentes/TabelaDeNumeros';
import { useT } from '../../nucleo/lingua';
import { cliqueDeDentro, useEndereco } from '../../nucleo/rota';
import { useVisao } from '../../nucleo/visao';
import { rounds as R } from '../../textos/rounds';
import { strats as T } from '../../textos/strats';
import { enderecoDoRound } from '../rounds/contas';
import { Res, Ver } from '../rounds/Linhas';
import { IrParaOsRounds } from '../rounds/StratComSeta';
import { roundsDaStrat, type Strat } from './contas';

const ANTES = 6;

interface Props {
  dados: Dados;
  filtro: FiltroBase;
  strat: Strat;
  /** Num quadro de meia largura (as melhores e as piores). */
  meia?: boolean;
  /** Abre um round, guardando o lugar da lista. */
  abrir: (para: string) => void;
}

/** Dentro de uma strat: o botão que leva a Rounds só com os dela, os números de cada jogador e os últimos rounds, com o vídeo. */
export function DetalheDaStrat({ dados, filtro, strat, meia, abrir }: Props) {
  const t = useT();
  const { busca } = useEndereco();
  const [tudo, setTudo] = useState(false);
  const { ve } = useVisao();
  const rounds = useMemo(() => roundsDaStrat(dados, filtro, strat), [dados, filtro, strat]);
  return (
    <div className="strat-dentro">
      {ve('strats.irParaRounds') && ve('rounds.lista') && (
        <div className="strat-ir">
          <IrParaOsRounds s={strat} ir={abrir} />
        </div>
      )}
      {ve('strats.jogadores') && (
        <section>
          <h3>{t(T.jogadores)}</h3>
          <TabelaDeNumeros jogadores={strat.jogadores} rounds={strat.vezes} roundsComKills={strat.roundsComKills} quadro={meia ? 'meia' : 'inteira'} />
        </section>
      )}
      {ve('strats.rounds') && (
        <section>
          <h3>{t(T.rounds)}</h3>
          <ol className="strat-rounds">
            {rounds.slice(0, tudo ? undefined : ANTES).map((i) => {
              const r = dados.rounds[i]!;
              const n = r.numero ?? '?';
              const dia = formatarDia(r.dia);
              const para = enderecoDoRound(busca, r, 'strats');
              return (
                <li key={i}>
                  <Res resultado={r.resultado} />
                  {ve('round') ? (
                    <a
                      href={para}
                      aria-label={t(R.abrirRound, { mapa: r.mapa, n, dia })}
                      onClick={(e) => {
                        if (!cliqueDeDentro(e)) return;
                        e.preventDefault();
                        abrir(para);
                      }}
                    >
                      {t(R.roundCurto, { n })}
                    </a>
                  ) : (
                    <span className="linha-item">{t(R.roundCurto, { n })}</span>
                  )}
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
      )}
    </div>
  );
}
