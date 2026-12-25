/**
 * Achar e assistir um round: a lista, do scrim mais novo ao mais antigo, com a faixa do aproveitamento em cima. Com um scrim só (quem
 * vem de VODs), do round 1 ao último, na ordem em que foi jogado.
 */
import { useMemo } from 'react';
import { Botao } from '../../componentes/Botao';
import { TituloExplicado } from '../../componentes/TituloExplicado';
import { Tira } from '../../componentes/Tira';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useEndereco } from '../../nucleo/rota';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { rounds as T } from '../../textos/rounds';
import { EnvioParado, Rodape } from '../comuns/Atualizado';
import { Grande } from '../inicio/Grande';
import type { PaginaDeDados } from '../inicio/Inicio';
import { BarraDeFiltros, LinkDaTabela, SemNada, TopoDeRounds, useFiltrosDeRounds } from './Comum';
import { comResultado, enderecoDoRound, faixaDosRounds, NA_FAIXA, type Parte, roundsDosFiltros } from './contas';
import { CabecalhoDosRounds, LinhaDeRound, SEM } from './Linhas';
import { useLinhasDaLista } from './memoria';

export function Rounds({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { busca } = useEndereco();
  const { filtros } = useFiltrosComuns();
  const { valores, extras, scrim } = useFiltrosDeRounds(dados, 'rounds');
  const { mapa, lado, res, bomb, strat } = valores;
  const indices = useMemo(() => roundsDosFiltros(dados, filtros, { mapa, lado, bomb, strat }, scrim?.rounds ?? null), [dados, filtros, mapa, lado, bomb, strat, scrim]);
  const { ve } = useVisao();
  // o resultado só escolhe o que a lista mostra: sem ela, o filtro não teria o que fazer
  const veLista = ve('rounds.lista');
  const lista = useMemo(() => {
    const novosPrimeiro = comResultado(dados, indices, veLista ? res : '');
    return scrim ? [...novosPrimeiro].reverse() : novosPrimeiro;
  }, [dados, indices, res, veLista, scrim]);
  const { linhas, mais, abrir } = useLinhasDaLista();

  return (
    <>
      <TopoDeRounds dados={dados} ativo="rounds" indices={lista} conferidaEm={conferidaEm} />
      <EnvioParado conferidaEm={conferidaEm} />
      <BarraDeFiltros tela={t(T.titulo)} dados={dados} extras={veLista ? extras : extras.filter((e) => e.id !== 'res')} />
      {lista.length === 0 ? (
        <SemNada titulo={t(T.semRounds)} />
      ) : (
        <>
          {ve('rounds.numeros') && <Faixa dados={dados} indices={indices} />}
          {veLista && (
            <section className="cartao lista rounds">
              <CabecalhoDosRounds />
              <ol>
                {lista.slice(0, linhas).map((i) => (
                  <LinhaDeRound key={i} dados={dados} i={i} para={enderecoDoRound(busca, dados.rounds[i]!)} aoAbrir={abrir} />
                ))}
              </ol>
              <div className="pe-lista">
                <span>{t(T.mostrando, { a: Math.min(linhas, lista.length), b: lista.length })}</span>
                {lista.length > linhas && <Botao onClick={mais}>{t(T.mostrarMais)}</Botao>}
              </div>
            </section>
          )}
          <LinkDaTabela />
        </>
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} />
    </>
  );
}

/** A faixa conta W e L dos filtros (o filtro de resultado só escolhe o que a lista mostra). */
function Faixa({ dados, indices }: Pick<PaginaDeDados, 'dados'> & { indices: readonly number[] }) {
  const t = useT();
  const { lingua } = useLingua();
  const f = useMemo(() => faixaDosRounds(dados, indices), [dados, indices]);
  const pct = (p: Parte) => (p.n ? porCento(p.w / p.n, 0, lingua) : SEM);
  const itens = f.ultimos.map((i) => {
    const r = dados.rounds[i]!;
    const nome = t(r.resultado === 'W' ? I.vitoria : I.derrota);
    return { chave: i, resultado: r.resultado!, letra: t(r.resultado === 'W' ? I.letraW : I.letraL), descricao: `${r.mapa} ${t(T.roundCurto, { n: r.numero ?? '?' })}: ${nome}` };
  });
  return (
    <section className="principal banda">
      <div className="bd-num">
        <h2>{t(T.winrateDeRounds)}</h2>
        <b className="num">{f.total.n ? <Grande valor={f.total.w / f.total.n} /> : SEM}</b>
        <span>{t(I.deRounds, { w: f.total.w, n: f.total.n })}</span>
      </div>
      <dl className="bd-lados">
        <div className="atk">
          <dt>{t(I.ataque)}</dt>
          <dd>{pct(f.atk)}</dd>
        </div>
        <div className="def">
          <dt>{t(I.defesa)}</dt>
          <dd>{pct(f.def)}</dd>
        </div>
        <div>
          <dt>
            <TituloExplicado qual="opk" />
          </dt>
          <dd>{pct(f.duelos)}</dd>
        </div>
      </dl>
      {itens.length > 0 && (
        <div className="bd-ult">
          <h3>
            <span className="so-pc">{t(T.ultimosRounds, { n: Math.min(itens.length, NA_FAIXA) })}</span>
            <span className="so-cel">{t(T.ultimosRounds, { n: Math.min(itens.length, NA_FAIXA / 2) })}</span>
          </h3>
          <Tira itens={itens} classe="vinte" />
          <p className="eixo" aria-hidden="true">
            <span>{t(I.antigo)}</span>
            <span>{t(I.recente)}</span>
          </p>
        </div>
      )}
    </section>
  );
}
