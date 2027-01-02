/** Os operadores do cenário, ataque e defesa lado a lado: quanto foram usados, quanto ganharam e quanto foram banidos. */
import { useMemo, useState } from 'react';
import type { LadoDosStats, Stats } from '../../../../shared/stats.ts';
import { Trilho } from '../../componentes/Barras';
import { type Ordem, ordenarLinhas } from '../../componentes/ordem';
import { TitulosComSeta, type TituloComSeta } from '../../componentes/TitulosComSeta';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { mapas as M } from '../../textos/mapas';
import { statsPage as T } from '../../textos/statsPage';
import { vods as V } from '../../textos/vods';
import { ComTodos } from './ComTodos';
import { cobertura, type LinhaDeOperador, linhasDosOperadores, minimoEntre, PISO, type Recorte } from './contas';
import { OperadorDaFonte } from './Imagens';
import { OQueCobre } from './OQueCobre';
import type { Escolhas } from './useEscolhas';

const ANTES = 10;
const LADOS = [['atk', 'Attack'], ['def', 'Defense']] as const satisfies readonly (readonly ['atk' | 'def', LadoDosStats])[];

export function Operadores({ stats, escolhas }: { stats: Stats; escolhas: Escolhas }) {
  const t = useT();
  const { recorte, time } = escolhas;
  const lideres = useMemo(
    () =>
      LADOS.flatMap(([lado, chave]) => {
        const linhas = linhasDosOperadores(stats, chave, recorte, time);
        const maior = (valor: (l: LinhaDeOperador) => number) => [...linhas].sort((a, b) => valor(b) - valor(a))[0];
        const [usado, banido] = [maior((l) => l.picks.n), maior((l) => l.bans)];
        return [
          ...(usado && usado.picks.n > 0 ? [{ id: `${lado}-usado`, lado, rotulo: T.maisUsado, nome: usado.nome, valor: t(T.nRounds, { n: usado.picks.n }) }] : []),
          ...(banido && banido.bans > 0 ? [{ id: `${lado}-banido`, lado, rotulo: T.maisBanido, nome: banido.nome, valor: t(T.nBans, { n: banido.bans }) }] : []),
        ];
      }),
    [stats, recorte, time, t],
  );
  return (
    <>
      {lideres.length > 0 && (
        <section className="principal st-lideres st-dos-ops" aria-label={t(T.lideres)}>
          <ul>
            {lideres.map(({ id, lado, rotulo, nome, valor }) => (
              <li key={id}>
                <OperadorDaFonte nome={nome} />
                <span>
                  <small>
                    {t(rotulo)}, {t(lado === 'atk' ? I.ataque : I.defesa)}
                  </small>
                  <small>{valor}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="cartao">
        <ListasDeOperadores stats={stats} recorte={recorte} time={time} />
      </section>
    </>
  );
}

const SETAS = ['nome', 'picks', 'winrate', 'bans'] as const;
type Seta = (typeof SETAS)[number];
const TITULOS: Record<Seta, TituloComSeta> = {
  nome: { nome: T.operador, sentidos: { ascending: V.aZ, descending: V.zA }, texto: true },
  picks: { nome: T.rounds, sentidos: { ascending: T.menosPicks, descending: T.maisPicks } },
  winrate: { nome: T.winrate, sentidos: { ascending: M.menorPrimeiro, descending: M.maiorPrimeiro } },
  bans: { nome: T.bans, sentidos: { ascending: T.menosBans, descending: T.maisBans } },
};

/** As duas listas, cada uma com a ordem dela. Com um time, os que ele usou e os que ele baniu. */
export function ListasDeOperadores({ stats, recorte, time }: { stats: Stats; recorte: Recorte; time: string }) {
  const t = useT();
  const cobre = useMemo(() => cobertura(stats, 'operadores', recorte, time), [stats, recorte, time]);
  return (
    <>
      <OQueCobre cobre={cobre} />
      <div className="ops-dois">
        {LADOS.map(([lado, chave]) => (
          <section key={lado} aria-label={t(lado === 'atk' ? I.ataque : I.defesa)}>
            <h3 className={`lado-tag ${lado}`}>{t(lado === 'atk' ? I.ataque : I.defesa)}</h3>
            <Lista stats={stats} chave={chave} recorte={recorte} time={time} />
          </section>
        ))}
      </div>
    </>
  );
}

function Lista({ stats, chave, recorte, time }: { stats: Stats; chave: LadoDosStats; recorte: Recorte; time: string }) {
  const t = useT();
  const { lingua } = useLingua();
  const [ordem, setOrdem] = useState<Ordem>({ id: 'picks', sentido: 'descending' });
  const linhas = useMemo(() => linhasDosOperadores(stats, chave, recorte, time), [stats, chave, recorte, time]);
  if (linhas.length === 0) return <p className="sem-grafico">{t(T.nenhumNoFiltro)}</p>;
  const minimo = minimoEntre(linhas.map((l) => l.picks.n), PISO.bomb);
  const pouco = (l: LinhaDeOperador) => l.picks.n < minimo;
  const valor: Record<Seta, (l: LinhaDeOperador) => number | string | null> = { nome: (l) => l.nome, picks: (l) => l.picks.n, winrate: (l) => (pouco(l) ? null : l.picks.valor), bans: (l) => l.bans };
  const emOrdem = ordenarLinhas(linhas, valor[ordem.id as Seta], ordem.sentido);
  return (
    <div className="st-oplista">
      <ComTodos itens={emOrdem} antes={ANTES} mais={t(T.osNOperadores, { n: linhas.length })} menos={t(T.menosOperadores)}>
        {(aVista) => (
          <>
            <TitulosComSeta classe="st-op-titulos" setas={SETAS} titulos={TITULOS} ordem={ordem} aoOrdenar={setOrdem} />
            <ul>
              {aVista.map((l) => {
                const cor = pouco(l) ? undefined : l.picks.valor >= 0.5 ? 'bom' : 'ruim';
                return (
                  <li key={l.nome}>
                    <span className="st-op">
                      <OperadorDaFonte nome={l.nome} />
                      {pouco(l) && l.picks.n > 0 && <small>{t(T.abaixoDoMinimo, { n: minimo })}</small>}
                    </span>
                    <span className="st-rounds">{l.picks.n}</span>
                    <span className="celula-barra" title={l.picks.n > 0 ? t(I.deRounds, { w: l.picks.w, n: l.picks.n }) : undefined}>
                      {l.picks.n > 0 ? <Trilho valor={l.picks.valor} cor={cor} /> : <span className="trilho" />}
                      <b className={cor ?? 'fraco'}>{l.picks.n > 0 ? porCento(l.picks.valor, 0, lingua) : '-'}</b>
                    </span>
                    <span className="st-rounds">{l.bans}</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </ComTodos>
    </div>
  );
}
