/** Os jogadores do cenário: os líderes de cada número e a tabela de todos. */
import { type ReactNode, useMemo } from 'react';
import type { Stats } from '../../../../shared/stats.ts';
import { classes } from '../../componentes/classes';
import { Kd } from '../../componentes/Kd';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { type ContaExplicada, TituloExplicado } from '../../componentes/TituloExplicado';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { conversao as C } from '../../textos/conversao';
import { jogadores as J } from '../../textos/jogadores';
import { statsPage as T } from '../../textos/statsPage';
import type { Texto } from '../../textos/tipos';
import { ComTodos } from './ComTodos';
import { type LinhaDeJogador, linhasDosJogadores, minimoEntre, PISO } from './contas';
import { FotoDaFonte, LogoDaFonte } from './Imagens';
import type { Escolhas } from './useEscolhas';

const ANTES = 20;

export function Jogadores({ stats, escolhas }: { stats: Stats; escolhas: Escolhas }) {
  const t = useT();
  const { lingua } = useLingua();
  const { recorte, time } = escolhas;
  const linhas = useMemo(() => linhasDosJogadores(stats, recorte, time), [stats, recorte, time]);
  const minimo = minimoEntre(linhas.map((l) => l.rounds), PISO.mapa);
  if (linhas.length === 0) return <p className="cartao sem-grafico">{t(time && !Object.values(stats.jogadores).some((j) => j.time === time) ? T.semJogadores : T.nenhumNoFiltro)}</p>;
  const naDisputa = linhas.filter((l) => l.rounds >= minimo);
  const maior = (valor: (l: LinhaDeJogador) => number | null) => naDisputa.reduce<LinhaDeJogador | undefined>((m, l) => ((valor(l) ?? -1) > (m ? (valor(m) ?? -1) : -1) ? l : m), undefined);
  const pct = (v: number | null) => (v === null ? '-' : porCento(v, 0, lingua));
  const lideres: readonly { nome: Texto; conta?: ContaExplicada; rotulo: Texto; quem: LinhaDeJogador | undefined; valor: (l: LinhaDeJogador) => ReactNode }[] = [
    { nome: J.rating, rotulo: T.melhor, quem: maior((l) => l.rating), valor: (l) => numero(l.rating ?? 0, 2, lingua) },
    { nome: T.kost, conta: 'kost', rotulo: T.melhor, quem: maior((l) => l.kost), valor: (l) => pct(l.kost) },
    { nome: C.deOpk, conta: 'opk', rotulo: T.melhor, quem: maior((l) => (l.opk.n ? l.opk.valor : null)), valor: (l) => pct(l.opk.valor) },
    { nome: T.clutches, rotulo: T.mais, quem: maior((l) => l.clutches || null), valor: (l) => l.clutches },
  ];
  return (
    <>
      {naDisputa.length > 0 && (
        <section className="principal st-lideres" aria-label={t(T.lideres)}>
          <ul>
            {lideres.map(({ nome, conta, rotulo, quem, valor }) => quem && (
              <li key={nome.en}>
                <FotoDaFonte src={quem.foto} nome={quem.nome} />
                <span>
                  <small>
                    {t(rotulo)} {conta ? <TituloExplicado qual={conta} /> : t(nome)}
                  </small>
                  <strong>{quem.nome}</strong>
                  <small>{quem.time}</small>
                </span>
                <b>{valor(quem)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="cartao">
        {time && <p className="nota sub">{t(T.jogadoresDeAntes)}</p>}
        <TabelaDeJogadores linhas={linhas} minimo={minimo} comTime={!time} />
      </section>
    </>
  );
}

/** Quem jogou menos que `minimo` rounds fica no fim das colunas de média, marcado. */
export function TabelaDeJogadores({ linhas, minimo, comTime = false }: { linhas: readonly LinhaDeJogador[]; minimo: number; comTime?: boolean }) {
  const t = useT();
  const { lingua } = useLingua();
  const pouco = (l: LinhaDeJogador) => l.rounds < minimo;
  const pct = (v: number | null) => (v === null ? '-' : porCento(v, 0, lingua));
  const media = (valor: (l: LinhaDeJogador) => number | null) => (l: LinhaDeJogador) => (pouco(l) ? null : valor(l));
  const colunas: Coluna<LinhaDeJogador>[] = [
    {
      id: 'nome', titulo: t(T.jogador), valor: (l) => l.nome, texto: true,
      celula: (l) => (
        <span className={classes('st-jogador', pouco(l) && 'fraco')}>
          <FotoDaFonte src={l.foto} nome={l.nome} />
          <span>
            <strong>{l.nome}</strong>
            {pouco(l) ? <small>{t(T.abaixoDoMinimo, { n: minimo })}</small> : comTime && <small><LogoDaFonte src={l.logo} nome={l.time} tamanho="mini" />{l.time}</small>}
          </span>
        </span>
      ),
    },
    { id: 'rounds', titulo: t(T.rounds), valor: (l) => l.rounds, celula: (l) => l.rounds },
    { id: 'rating', titulo: t(J.rating), valor: media((l) => l.rating), celula: (l) => (l.rating === null ? '-' : <b>{numero(l.rating, 2, lingua)}</b>) },
    { id: 'kd', titulo: t(T.kd), valor: media((l) => l.kd), celula: (l) => <Kd kills={l.kills} mortes={l.deaths} />, classe: 'c-kd' },
    { id: 'kpr', titulo: t(T.kpr), valor: media((l) => l.kpr), celula: (l) => numero(l.kpr, 2, lingua) },
    { id: 'kost', titulo: t(T.kost), conta: 'kost', valor: media((l) => l.kost), celula: (l) => pct(l.kost) },
    { id: 'hs', titulo: t(T.hs), valor: media((l) => l.hs), celula: (l) => pct(l.hs) },
    { id: 'opk', titulo: t(C.deOpk), conta: 'opk', valor: media((l) => (l.opk.n ? l.opk.valor : null)), celula: (l) => (l.opk.n ? <span title={t(T.opkEOpd, { opk: l.opk.w, opd: l.opk.n - l.opk.w })}>{pct(l.opk.valor)}</span> : '-') },
    { id: 'plants', titulo: t(T.plants), valor: (l) => l.plants, celula: (l) => l.plants },
    { id: 'clutches', titulo: t(T.clutches), valor: (l) => l.clutches, celula: (l) => l.clutches },
  ];
  return (
    <ComTodos itens={linhas} antes={ANTES} mais={t(T.osNJogadores, { n: linhas.length })} menos={t(T.menosJogadores)}>
      {(_, tudo) => <Tabela colunas={colunas} linhas={linhas} {...(!tudo && { ate: ANTES })} chave={(l) => l.chave} rotulo={t(T.abaJogadores)} inicial={{ id: 'rating', sentido: 'descending' }} classe="mapas st-tabela" />}
    </ComTodos>
  );
}
