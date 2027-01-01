/** As partidas oficiais, da mais nova para a mais velha. Uma aberta mostra os mapas, o veto e os números de cada jogador. Não vêm da planilha. */
import { Fragment, useId, useState } from 'react';
import type { RespostaDaPartida, RespostaPartidas, ResumoDaPartida } from '../../../../shared/partidas.ts';
import { chaveDoTime } from '../../../../shared/times.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { classes } from '../../componentes/classes';
import { Escolha } from '../../componentes/Campo';
import { Carregando, Erro, Vazio } from '../../componentes/Estados';
import { IconeChevron, IconeTrofeu } from '../../componentes/Icones';
import { LogoDoTime } from '../../componentes/LogoDoTime';
import { Miniatura } from '../../componentes/Miniatura';
import { diaNaLingua } from '../../nucleo/atualizado';
import { mostrarData } from '../../nucleo/datas';
import { PARTIDAS_EM_PESSOAS } from '../../nucleo/destinos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useTeamDisplayName } from '../../nucleo/logos';
import { Link } from '../../nucleo/rota';
import { usePedido } from '../../nucleo/usePedido';
import { partidas as T } from '../../textos/partidas';
import { Jogadores, Veto } from './Detalhes';
import { AvisoDaSincronizacao } from './Sincronizacao';

const POR_VEZ = 30;
const TODOS = '';

export function Partidas() {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  const { resposta, erro, recarregar } = usePedido<RespostaPartidas>('/api/partidas');
  const [campeonato, setCampeonato] = useState(TODOS);
  const [time, setTime] = useState(TODOS);
  const [mostrar, setMostrar] = useState(POR_VEZ);
  const [aberta, setAberta] = useState<string | null>(null);

  const cabeca = (sub?: string) => <Cabeca titulo={t(T.titulo)} sub={sub} />;
  if (!resposta) {
    return (
      <>
        {cabeca()}
        {erro ? <Erro erro={erro} aoTentar={recarregar} /> : <Carregando />}
      </>
    );
  }
  const { partidas, situacao, naoMapeados = [] } = resposta;
  const campeonatos = [...new Set(partidas.map((p) => p.campeonato))];
  // o mesmo time escrito de dois jeitos na fonte é uma opção só
  const times = new Map(partidas.flatMap((p) => [p.time1, p.time2]).map((nome) => [chaveDoTime(nome), nomeDe(nome)]));
  const naTela = partidas.filter((p) => (campeonato === TODOS || p.campeonato === campeonato) && (time === TODOS || [p.time1, p.time2].some((n) => chaveDoTime(n) === time)));
  const filtrar = (mudar: () => void) => {
    mudar();
    setMostrar(POR_VEZ);
  };

  return (
    <>
      <Cabeca titulo={t(T.titulo)} sub={partidas.length > 0 && t(T.contagem, { n: naTela.length })}>
        {partidas.length > 0 && (
          <div className="cabeca-f po-filtros">
            <Escolha
              rotulo={t(T.campeonato)}
              valor={campeonato}
              ligada={campeonato !== TODOS}
              opcoes={[{ valor: TODOS, nome: t(T.todosOsCampeonatos) }, ...campeonatos.map((c) => ({ valor: c, nome: c }))]}
              aoMudar={(v) => filtrar(() => setCampeonato(v))}
            />
            <Escolha
              rotulo={t(T.time)}
              valor={time}
              ligada={time !== TODOS}
              opcoes={[{ valor: TODOS, nome: t(T.todosOsTimes) }, ...[...times].map(([valor, nome]) => ({ valor, nome })).sort((x, y) => x.nome.localeCompare(y.nome))]}
              aoMudar={(v) => filtrar(() => setTime(v))}
            />
          </div>
        )}
      </Cabeca>
      {erro && <Erro erro={erro} aoTentar={recarregar} />}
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
      {naoMapeados.length > 0 && <p className="nota po-nota">{t(T.naoMapeados, { times: naoMapeados.map(nomeDe).join(', ') })}</p>}
      {partidas.length === 0 ? (
        <Vazio titulo={t(T.nenhuma)} icone={<IconeTrofeu />} />
      ) : naTela.length === 0 ? (
        <p className="nota po-nota">{t(T.nenhumaNoFiltro)}</p>
      ) : (
        <ul className="cartao po-lista">
          {naTela.slice(0, mostrar).map((p) => (
            <Linha key={p.id} partida={p} aberta={p.id === aberta} aoTocar={() => setAberta(p.id === aberta ? null : p.id)} semMapa={naoMapeados} />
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

function Linha({ partida: p, aberta, aoTocar, semMapa }: { partida: ResumoDaPartida; aberta: boolean; aoTocar: () => void; semMapa: readonly string[] }) {
  const t = useT();
  const { lingua } = useLingua();
  const nomeDe = useTeamDisplayName();
  const id = useId();
  const lado = (nome: string, placar: number, outro: number) => (
    <span className={classes('po-time', placar > outro && 'ganhou')}>
      <LogoDoTime time={nome} />
      <span className="po-nome">
        {nomeDe(nome)}
        {semMapa.includes(nome) && <small className="po-cru">{t(T.naoMapeado)}</small>}
      </span>
      <b>{placar}</b>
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
        {aberta && <Aberta resumo={p} />}
      </div>
    </li>
  );
}

function Aberta({ resumo: p }: { resumo: ResumoDaPartida }) {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  const { resposta, erro, recarregar } = usePedido<RespostaDaPartida>(`/api/partidas/${p.id}`);
  const veto = resposta?.partida.veto;
  const jogadores = resposta?.partida.jogadores;
  const times = [p.time1, p.time2] as const;
  return (
    <>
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
                <b aria-label={t(T.placar, { time1: nomeDe(p.time1), a: m.placar1, b: m.placar2, time2: nomeDe(p.time2) })}>
                  {m.placar1}-{m.placar2}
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
