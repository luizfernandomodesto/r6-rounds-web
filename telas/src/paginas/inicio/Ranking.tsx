import { useState } from 'react';
import { BarraWDL, Trilho } from '../../componentes/Barras';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeSeta } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { Seg } from '../../componentes/Seg';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom, soComuns } from '../../nucleo/filtros';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { inicio as I } from '../../textos/inicio';
import { type ContasDoInicio, type Lado, MINIMO_DE_ROUNDS_DO_MAPA, ranking } from './contas';

/** Quantos mapas aparecem antes do "todos" (no celular o css mostra 3). */
const ANTES = 5;
const NO_CELULAR = 3;

/** Mapas do melhor para o pior. No ataque ou na defesa, o número é o winrate de rounds daquele lado. */
export function Ranking({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const [lado, setLado] = useState<Lado>('geral');
  const [tudo, setTudo] = useState(false);
  const lista = ranking(contas.mapas, lado);
  // o pior mapa com amostra, quando ficaria escondido: a tela responde "onde vai mal" sem precisar abrir a lista
  const iPior = lista.reduce((ultimo, x, i) => (x.poucos ? ultimo : i), -1);
  const pior = !tudo && iPior >= NO_CELULAR ? lista[iPior] : undefined;
  return (
    <section className={classes('cartao', 'g-rank', 'ranking', tudo && 'tudo')} data-modo={lado}>
      <div className="cab">
        <h2>{t(I.mapasPorWinrate)}</h2>
      </div>
      <Seg
        rotulo={t(I.mapasPorWinrate)}
        valor={lado}
        aoMudar={setLado}
        opcoes={[
          { valor: 'geral', nome: t(I.geral) },
          { valor: 'atk', nome: t(I.ataque) },
          { valor: 'def', nome: t(I.defesa) },
        ]}
      />
      <ol>
        {lista.map(({ mapa: m, valor, poucos }, i) => (
          <li key={m.mapa} className={classes(i >= ANTES && 'extra', poucos && 'poucos')}>
            <Link para={enderecoCom(CAMINHOS.mapas, busca, { mapa: m.mapa })}>
              <Miniatura mapa={m.mapa} />
              <span className="rk-nome">
                <strong>{m.mapa}</strong>
                <span>{lado === 'geral' ? t(I.ved, { w: m.vitorias, d: m.empates, l: m.derrotas }) : t(I.deRounds, { w: m[lado].w, n: m[lado].n })}</span>
                {poucos && <em>{t(I.abaixoDoMinimo, { n: MINIMO_DE_ROUNDS_DO_MAPA })}</em>}
              </span>
              <span className="rk-meio">
                <span className="rk-lados">
                  <span className="atk">
                    {t(I.atq)} {porCento(m.atk.valor, 0, lingua)}
                  </span>
                  <span className="def">
                    {t(I.def)} {porCento(m.def.valor, 0, lingua)}
                  </span>
                </span>
                <BarraWDL w={m.vitorias} d={m.empates} l={m.derrotas} />
                {lado !== 'geral' && <Trilho valor={valor} cor={lado} />}
              </span>
              <b className={classes('rk-pct', poucos ? 'fraco' : valor >= 0.5 ? 'bom' : 'ruim')}>{porCento(valor, 0, lingua)}</b>
            </Link>
          </li>
        ))}
      </ol>
      {pior && (
        <p className={classes('rk-pior', iPior < ANTES && 'so-cel')}>
          <Link para={enderecoCom(CAMINHOS.mapas, busca, { mapa: pior.mapa.mapa })}>
            <span>{t(I.piorMapa)}</span>
            <strong>{pior.mapa.mapa}</strong>
            <b className={pior.valor >= 0.5 ? 'bom' : 'ruim'}>{porCento(pior.valor, 0, lingua)}</b>
          </Link>
        </p>
      )}
      <div className="rk-pe">
        {lista.length > 3 ? (
          <Botao className={lista.length <= ANTES ? 'so-cel' : undefined} aria-expanded={tudo} onClick={() => setTudo((a) => !a)}>
            {tudo ? t(I.menosMapas) : t(I.todosOsMapas, { n: lista.length })}
          </Botao>
        ) : (
          <span />
        )}
        <Link className="link" para={CAMINHOS.tabela + soComuns(busca)}>
          {t(I.tabelaDeMapas)}
          <IconeSeta />
        </Link>
      </div>
    </section>
  );
}
