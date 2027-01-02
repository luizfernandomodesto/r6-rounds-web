/**
 * As partidas oficiais, da mais nova para a mais velha. Uma aberta mostra os mapas, o veto e os números de cada time e de cada jogador. Não
 * vêm da planilha, e os times também não são os dela: nome e logo são os da fonte, sem passar pelos nomes nem pelas logos dos treinos.
 */
import { Fragment, useId, useState } from 'react';
import type { LigaDoCampeonato, RespostaDaPartida, RespostaLogosOficiais, RespostaPartidas, ResumoDaPartida } from '../../../../shared/partidas.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { classes } from '../../componentes/classes';
import { Escolha } from '../../componentes/Campo';
import { Carregando, Erro, Vazio } from '../../componentes/Estados';
import { IconeBusca, IconeChevron, IconeFechar, IconeTrofeu } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { diaNaLingua } from '../../nucleo/atualizado';
import { mostrarData } from '../../nucleo/datas';
import { PARTIDAS_EM_PESSOAS } from '../../nucleo/destinos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link } from '../../nucleo/rota';
import { usePedido } from '../../nucleo/usePedido';
import { partidas as T } from '../../textos/partidas';
import { type Escolhas, escolher, TODOS } from './contas';
import { Jogadores, NumerosDosTimes, SEM, Veto } from './Detalhes';
import { LogoOficial } from './LogoOficial';
import { AvisoDaSincronizacao } from './Sincronizacao';

const POR_VEZ = 30;
const PERIODOS = [7, 30, 90] as const;

export function Partidas() {
  const t = useT();
  const { resposta, erro, recarregar } = usePedido<RespostaPartidas>('/api/partidas');
  // (sem elas, ou enquanto não chegam, os times aparecem com as iniciais)
  const dasLogos = usePedido<RespostaLogosOficiais>('/api/partidas/logos');
  const logos = dasLogos.resposta?.logos;
  const deNovo = () => {
    recarregar();
    dasLogos.recarregar();
  };
  const [escolhas, setEscolhas] = useState<Escolhas>({ texto: '', periodo: TODOS, campeonato: TODOS, time: TODOS });
  const [mostrar, setMostrar] = useState(POR_VEZ);
  const [aberta, setAberta] = useState<string | null>(null);

  const cabeca = (sub?: string) => <Cabeca titulo={t(T.titulo)} sub={sub} />;
  if (!resposta) {
    return (
      <>
        {cabeca()}
        {erro ? <Erro erro={erro} aoTentar={deNovo} /> : <Carregando />}
      </>
    );
  }
  const { partidas, ligas, situacao } = resposta;
  const { texto, periodo, campeonato, time } = escolhas;
  const campeonatos = [...new Set(partidas.map((p) => p.campeonato))];
  const times = [...new Set(partidas.flatMap((p) => [p.time1, p.time2]))].sort((x, y) => x.localeCompare(y));
  const naTela = escolher(partidas, ligas, escolhas);
  const filtrar = (mudou: Partial<Escolhas>) => {
    setEscolhas({ ...escolhas, ...mudou });
    setMostrar(POR_VEZ);
  };

  return (
    <>
      <Cabeca titulo={t(T.titulo)} sub={partidas.length > 0 && t(T.contagem, { n: naTela.length })}>
        {partidas.length > 0 && (
          <div className="cabeca-f po-filtros">
            <span className="vod-busca entrada">
              <IconeBusca />
              <input type="search" value={texto} placeholder={t(T.buscar)} aria-label={t(T.buscar)} maxLength={80} autoComplete="off" onChange={(e) => filtrar({ texto: e.target.value })} />
              {texto !== '' && (
                <button type="button" aria-label={t(T.limparBusca)} onClick={() => filtrar({ texto: '' })}>
                  <IconeFechar />
                </button>
              )}
            </span>
            <Escolha
              rotulo={t(T.periodo)}
              valor={periodo}
              ligada={periodo !== TODOS}
              opcoes={[{ valor: TODOS, nome: t(T.todoOPeriodo) }, ...PERIODOS.map((n) => ({ valor: String(n), nome: t(T.ultimosDias, { n }) }))]}
              aoMudar={(v) => filtrar({ periodo: v })}
            />
            <Escolha
              rotulo={t(T.campeonato)}
              valor={campeonato}
              ligada={campeonato !== TODOS}
              opcoes={[{ valor: TODOS, nome: t(T.todosOsCampeonatos) }, ...campeonatos.map((c) => ({ valor: c, nome: c }))]}
              aoMudar={(v) => filtrar({ campeonato: v })}
            />
            <Escolha
              rotulo={t(T.time)}
              valor={time}
              ligada={time !== TODOS}
              opcoes={[{ valor: TODOS, nome: t(T.todosOsTimes) }, ...times.map((nome) => ({ valor: nome, nome }))]}
              aoMudar={(v) => filtrar({ time: v })}
            />
          </div>
        )}
      </Cabeca>
      {erro && <Erro erro={erro} aoTentar={deNovo} />}
      {situacao && (
        <AvisoDaSincronizacao
          situacao={situacao}
          acao={
            <Link className="link" para={PARTIDAS_EM_PESSOAS}>
              {t(T.abrirPainel)}
            </Link>
          }
        />
      )}
      {partidas.length === 0 ? (
        <Vazio titulo={t(T.nenhuma)} icone={<IconeTrofeu />} />
      ) : naTela.length === 0 ? (
        <p className="nota po-nota">{t(T.nenhumaNoFiltro)}</p>
      ) : (
        <ul className="cartao po-lista">
          {naTela.slice(0, mostrar).map((p) => (
            <Linha key={p.id} partida={p} aberta={p.id === aberta} aoTocar={() => setAberta(p.id === aberta ? null : p.id)} logos={logos} liga={ligas.find((l) => l.campeonato === p.campeonato)} />
          ))}
        </ul>
      )}
      {naTela.length > mostrar && (
        <Botao className="po-mais" onClick={() => setMostrar((n) => n + POR_VEZ)}>
          {t(T.maisPartidas)}
        </Botao>
      )}
    </>
  );
}

interface DaLinha {
  partida: ResumoDaPartida;
  aberta: boolean;
  aoTocar: () => void;
  logos: RespostaLogosOficiais['logos'] | undefined;
  liga: LigaDoCampeonato | undefined;
}

function Linha({ partida: p, aberta, aoTocar, logos, liga }: DaLinha) {
  const t = useT();
  const { lingua } = useLingua();
  const id = useId();
  const lado = (nome: string, placar: number | null, outro: number | null) => (
    <span className={classes('po-time', placar !== null && outro !== null && placar > outro && 'ganhou')}>
      <LogoOficial time={nome} logos={logos} />
      <span className="po-nome">{nome}</span>
      <b>{placar ?? SEM}</b>
    </span>
  );
  return (
    <li>
      <button type="button" className="po-linha" aria-expanded={aberta} aria-controls={id} onClick={aoTocar}>
        <span className="po-quando">
          <strong>{diaNaLingua(mostrarData(p.dia), lingua)}</strong>
          <small>
            {p.campeonato}
            {p.fase !== null && ` · ${p.fase}`}
            {p.formato > 0 && ` · ${t(T.melhorDe, { n: p.formato })}`}
          </small>
        </span>
        <span className="po-jogo">
          {lado(p.time1, p.placar1, p.placar2)}
          {lado(p.time2, p.placar2, p.placar1)}
        </span>
        <IconeChevron />
      </button>
      <div id={id} hidden={!aberta} className="po-dentro">
        {aberta && <Aberta resumo={p} liga={liga} />}
      </div>
    </li>
  );
}

function Aberta({ resumo: p, liga }: { resumo: ResumoDaPartida; liga: LigaDoCampeonato | undefined }) {
  const t = useT();
  const { resposta, erro, recarregar } = usePedido<RespostaDaPartida>(`/api/partidas/${p.id}`);
  const veto = resposta?.partida.veto;
  const numeros = resposta?.partida.numeros;
  const jogadores = resposta?.partida.jogadores;
  const times = [p.time1, p.time2] as const;
  return (
    <>
      {liga && <p className="nota po-liga">{[liga.liga, liga.temporada !== null && !liga.liga.includes(String(liga.temporada)) && liga.temporada].filter(Boolean).join(' ')}</p>}
      <section>
        <h3>{t(T.mapas)}</h3>
        {p.mapas.length === 0 ? (
          <p className="nota">{t(T.semDado)}</p>
        ) : (
          <ul className="po-mapas">
            {p.mapas.map((m, i) => (
              <li key={i}>
                <Miniatura mapa={m.nome} />
                <span>{m.nome}</span>
                <b aria-label={t(T.placar, { time1: p.time1, a: m.placar1 ?? SEM, b: m.placar2 ?? SEM, time2: p.time2 })}>
                  {m.placar1 === null && m.placar2 === null ? t(T.semDado) : `${m.placar1 ?? SEM}-${m.placar2 ?? SEM}`}
                </b>
              </li>
            ))}
          </ul>
        )}
        <p className="nota">{t(T.ladosEOperadores)}</p>
      </section>
      {erro && <Erro erro={erro} aoTentar={recarregar} />}
      {!resposta && !erro && <Carregando />}
      {veto && <Veto veto={veto} times={times} />}
      {numeros && <NumerosDosTimes numeros={numeros} times={times} />}
      {jogadores && (
        <section>
          <h3>{t(T.jogadores)}</h3>
          {jogadores.length === 0 && <p className="nota">{t(T.semDado)}</p>}
          {([1, 2] as const).map((n) => (
            <Fragment key={n}>
              {jogadores.some((j) => j.time === n) && <Jogadores time={times[n - 1]!} jogadores={jogadores.filter((j) => j.time === n)} />}
            </Fragment>
          ))}
        </section>
      )}
    </>
  );
}
