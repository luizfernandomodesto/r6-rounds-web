/** O que o time tem a trabalhar nos últimos 30 dias: as strats e os mapas abaixo de 50% (as regras estão em aTrabalhar.ts). */
import type { ReactNode } from 'react';
import { bombCurto, type Lado } from '../../../../shared/painel/src/index.ts';
import { classes } from '../../componentes/classes';
import { IconeMapas, IconeSeta, IconeStrats } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom, escreverFiltros } from '../../nucleo/filtros';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link } from '../../nucleo/rota';
import { inicio as I } from '../../textos/inicio';
import { strats as S } from '../../textos/strats';
import type { Texto } from '../../textos/tipos';
import { SEM_BOMB } from '../rounds/contas';
import type { Strat } from '../strats/contas';
import { LADOS, type LadoFraco, type MapaFraco, MINIMO_DE_ROUNDS, repartir } from './aTrabalhar';
import { FILTRO_DA_HOME } from './contas';

/** As telas que abrem daqui abrem com o período da Home: os números batem. */
const COM_OS_30_DIAS = escreverFiltros(FILTRO_DA_HOME);
const NOME_DO_LADO: Record<Lado, Texto> = { atk: I.ataque, def: I.defesa };
/** Quantas strats (dos dois lados juntos) e quantos mapas cabem no quadro. */
const STRATS_NO_QUADRO = 6;
const MAPAS_NO_QUADRO = 4;

function Quadro({ id, titulo, icone, para, todos, vazio, children }: { id: string; titulo: string; icone: ReactNode; para: string; todos: string; vazio: string | null; children: ReactNode }) {
  const t = useT();
  return (
    <section className="cartao ht" id={id} aria-label={titulo}>
      <div className="cab">
        <h2>
          <span className="icq" aria-hidden="true">
            {icone}
          </span>
          <span>
            {titulo}
            <small>{t(I.abaixoDe50, { n: MINIMO_DE_ROUNDS })}</small>
          </span>
        </h2>
      </div>
      {vazio === null ? children : <p className="hm-nada">{vazio}</p>}
      <Link some className="botao hg-todos" para={para}>
        {todos}
        <IconeSeta />
      </Link>
    </section>
  );
}

export function StratsATrabalhar({ strats }: { strats: Record<Lado, readonly Strat[]> }) {
  const t = useT();
  const { lingua } = useLingua();
  const cabem = repartir(strats, STRATS_NO_QUADRO);
  const lados = LADOS.filter((lado) => cabem[lado] > 0);
  return (
    <Quadro
      id="strats-to-work-on"
      titulo={t(I.stratsATrabalhar)}
      icone={<IconeStrats />}
      para={CAMINHOS.strats + COM_OS_30_DIAS}
      todos={t(S.todas)}
      vazio={lados.length ? null : t(S.semPiores)}
    >
      <div className="ht-lados">
        {lados.map((lado) => (
          <table key={lado} className="ht-strats" aria-label={t(lado === 'atk' ? S.asDoAtk : S.asDaDef)}>
            <thead>
              <tr>
                <th scope="col">
                  <span className={`lado-tag ${lado}`}>{t(NOME_DO_LADO[lado])}</span>
                </th>
                <th scope="col">{t(S.vezes)}</th>
                <th scope="col">{t(S.winrate)}</th>
              </tr>
            </thead>
            <tbody>
              {strats[lado].slice(0, cabem[lado]).map((s) => (
                <tr key={s.chave}>
                  <th scope="row">
                    <Link className="ht-nome" para={enderecoCom(CAMINHOS.strats, COM_OS_30_DIAS, { mapa: s.mapa, lado, bomb: s.bomb || SEM_BOMB, ver: s.chave })}>
                      <Miniatura mapa={s.mapa} />
                      <span>
                        <b>{s.strat}</b>
                        <small>
                          {s.mapa}, {bombCurto(s.bomb) || t(S.semBomb)}
                        </small>
                      </span>
                    </Link>
                  </th>
                  <td>{s.vezes}</td>
                  <td className="ruim">
                    <b>{porCento(s.winPctDecididos, 0, lingua)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </Quadro>
  );
}

export function MapasATrabalhar({ mapas }: { mapas: readonly MapaFraco[] }) {
  const t = useT();
  return (
    <Quadro
      id="maps-to-work-on"
      titulo={t(I.mapasATrabalhar)}
      icone={<IconeMapas />}
      para={CAMINHOS.todosOsMapas + COM_OS_30_DIAS}
      todos={t(I.todosOsMapas)}
      vazio={mapas.length ? null : t(I.semMapasFracos)}
    >
      <ul className="ht-mapas">
        {mapas.slice(0, MAPAS_NO_QUADRO).map((m) => (
          <li key={m.mapa}>
            <Link para={enderecoCom(CAMINHOS.mapas, COM_OS_30_DIAS, { mapa: m.mapa })}>
              <Miniatura mapa={m.mapa} />
              <b>{m.mapa}</b>
              {m.lados.map((l) => (
                <DoLado key={l.lado} {...l} />
              ))}
            </Link>
          </li>
        ))}
      </ul>
    </Quadro>
  );
}

function DoLado({ lado, taxa, bombs }: LadoFraco) {
  const t = useT();
  const { lingua } = useLingua();
  const pct = (valor: number) => porCento(valor, 0, lingua);
  return (
    <span className="ht-lado">
      <span className={`lado-tag ${lado}`}>
        {t(NOME_DO_LADO[lado])} <b className={classes(taxa.n > 0 && Math.round(100 * taxa.valor) < 50 && 'ruim')}>{taxa.n > 0 ? pct(taxa.valor) : '-'}</b>
      </span>
      {bombs.map((b) => (
        <span key={b.nome} className="ht-bomb">
          {b.nome} <b>{pct(b.taxa.valor)}</b>
        </span>
      ))}
    </span>
  );
}
