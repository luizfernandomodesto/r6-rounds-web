import { Fragment, useEffect, useId, useMemo, useState } from 'react';
import { linkSeguro } from '../../../../shared/colunas';
import { type BansDaMetade, type Dados, formatarDia, type MapaJogado, type Placar as Metade } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeBusca, IconeChevron, IconeFechar, IconePlay, IconeSeta } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { Operador } from '../../componentes/Operador';
import { type FiltrosComuns, temFiltro } from '../../nucleo/filtros';
import { ENTRE_PLACARES, placar } from '../../nucleo/formatos';
import { useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { enderecoDoScrim } from '../../nucleo/scrim';
import { useFiltroDaPagina } from '../../nucleo/useFiltros';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { vods as V } from '../../textos/vods';
import { buscarVods, mapasDaLista, scrimsDaLista } from './vods';

export const NO_COMECO = 8;
export const POR_VEZ = 20;
/** O texto só vai para o endereço quando a pessoa para de digitar: cada endereço novo pergunta ao servidor. */
const ESPERA_DA_BUSCA = 500;

const LETRA = { W: I.letraW, L: I.letraL, T: I.letraT } as const;
const NOME = { W: I.vitoria, L: I.derrota, T: I.empate } as const;

const nomes = (bans: readonly string[]) => bans.filter(Boolean);
export const temBans = (b: BansDaMetade): boolean => nomes(b.nossos).length + nomes(b.deles).length > 0;

function Bans({ titulo, lado, bans, metade }: { titulo: string; lado: 'atk' | 'def'; bans: BansDaMetade; metade: Metade | null }) {
  const t = useT();
  // no ataque o time bane defensores e o adversário bane atacantes; na defesa é o contrário
  const linhas = [
    { quem: t(V.bansDoTime), lista: nomes(bans.nossos), ladoDeles: lado === 'atk' ? 'def' : 'atk' },
    { quem: t(V.bansDoAdversario), lista: nomes(bans.deles), ladoDeles: lado },
  ] as const;
  return (
    <div className="bans-metade">
      <h3 className={lado}>
        {titulo}
        {metade && <b>{placar(metade.nos, metade.eles)}</b>}
      </h3>
      {temBans(bans) ? (
        linhas.map(({ quem, lista, ladoDeles }) => (
          <Fragment key={quem}>
            <h4>{quem}</h4>
            {lista.length ? (
              <ul className="chips-ban">
                {lista.map((b, i) => (
                  <li key={`${b}-${i}`}>
                    <Operador operador={b} lado={ladoDeles} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nota">-</p>
            )}
          </Fragment>
        ))
      ) : (
        <p className="nota">{t(V.semBans)}</p>
      )}
    </div>
  );
}

/** Uma linha: tocar nela abre os bans e o atalho para os rounds; o botão da direita abre o vídeo. */
function UmVod({ jogo, rounds }: { jogo: MapaJogado; rounds: string | null }) {
  const t = useT();
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const { atk, def, resultado } = jogo;
  const mapa = jogo.mapa || t(V.semMapa);
  const dia = jogo.dia === null ? t(V.semData) : formatarDia(jogo.dia);
  const video = linkSeguro(jogo.link);
  const semNome = t(I.semAdversario);
  return (
    <li className={classes('vod', aberto && 'aberto')}>
      <div className="vod-linha">
        <Miniatura mapa={jogo.mapa} />
        <button type="button" className="vod-abre" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((a) => !a)}>
          <strong>{mapa}</strong>
          <IconeChevron />
        </button>
        <span className="vod-adv">{jogo.adversario || semNome}</span>
        <span className="vod-dia">{dia}</span>
        <span className="vod-tier">{jogo.tier ?? '-'}</span>
        <span className="vod-atk">{atk ? placar(atk.nos, atk.eles) : '-'}</span>
        <span className="vod-def">{def ? placar(def.nos, def.eles) : '-'}</span>
        <span className="vod-res">
          {atk && def && (
            <span className="u-placar">
              {atk.nos + def.nos}
              <i>{ENTRE_PLACARES}</i>
              {atk.eles + def.eles}
            </span>
          )}
          {resultado && (
            <span className={`res res-${resultado}`} title={t(NOME[resultado])}>
              <span className="so-leitor">{t(NOME[resultado])}</span>
              <span aria-hidden="true">{t(LETRA[resultado])}</span>
            </span>
          )}
        </span>
        {video ? (
          <a className="vod-ver" href={video} target="_blank" rel="noopener noreferrer" aria-label={t(V.abrirVideo, { mapa, dia })}>
            <IconePlay />
            <span>{t(V.assistir)}</span>
          </a>
        ) : (
          <span className="vod-sem">{t(V.semVideo)}</span>
        )}
      </div>
      <div className="vod-mais" id={id} hidden={!aberto}>
        {aberto && (
          <>
            <div className="bans">
              <Bans titulo={t(V.noAtaque)} lado="atk" bans={jogo.bansAtk} metade={atk} />
              <Bans titulo={t(V.naDefesa)} lado="def" bans={jogo.bansDef} metade={def} />
            </div>
            {rounds && (
              <Link className="link" para={rounds}>
                {t(V.verRounds)}
                <IconeSeta />
              </Link>
            )}
          </>
        )}
      </div>
    </li>
  );
}

/** A parte de baixo da Homepage da planilha: achar um mapa jogado e abrir o vídeo dele. */
export function Vods({ dados, filtros, limparFiltros }: { dados: Dados; filtros: FiltrosComuns; limparFiltros: () => void }) {
  const t = useT();
  const { busca } = useEndereco();
  const [mapa, setMapa] = useFiltroDaPagina('mapa');
  const [noEndereco, setNoEndereco] = useFiltroDaPagina('q');
  const [texto, setTexto] = useState(noEndereco);
  const [quantos, setQuantos] = useState(NO_COMECO);
  useEffect(() => {
    if (texto.trim() === noEndereco) return;
    const relogio = window.setTimeout(() => setNoEndereco(texto.trim()), ESPERA_DA_BUSCA);
    return () => window.clearTimeout(relogio);
  }, [texto, noEndereco, setNoEndereco]);

  const lista = useMemo(() => scrimsDaLista(dados, filtros), [dados, filtros]);
  const achados = useMemo(() => buscarVods(lista, texto, mapa), [lista, texto, mapa]);
  const mapas = useMemo(() => mapasDaLista(lista, mapa), [lista, mapa]);
  // escolha nova: volta para o começo da lista
  const chave = JSON.stringify([filtros, texto.trim(), mapa]);
  const [vista, setVista] = useState(chave);
  if (vista !== chave) {
    setVista(chave);
    setQuantos(NO_COMECO);
  }

  const opcao = (nome: string, rotulo: string) => (
    <button key={nome || 'todos'} type="button" aria-pressed={nome.toLowerCase() === mapa.toLowerCase()} onClick={() => setMapa(nome)}>
      {nome && <Miniatura mapa={nome} tamanho="mini" />}
      <span>{rotulo}</span>
    </button>
  );

  return (
    <section className="cartao g-vods" aria-label={t(V.titulo)}>
      <div className="cab">
        <h2>{t(V.titulo)}</h2>
        <span className="nota vod-quantos" role="status">
          {achados.length === 1 ? t(I.umScrim) : t(I.scrims, { n: achados.length })}
        </span>
      </div>
      <div className="vod-busca entrada">
        <IconeBusca />
        <input type="search" value={texto} placeholder={t(V.buscar)} aria-label={t(V.buscar)} maxLength={80} autoComplete="off" onChange={(e) => setTexto(e.target.value)} />
        {texto && (
          <button type="button" aria-label={t(V.limparBusca)} onClick={() => setTexto('')}>
            <IconeFechar />
          </button>
        )}
      </div>
      <div className="seletor vod-mapas" role="group" aria-label={t(V.mapa)}>
        {opcao('', t(V.todosOsMapas))}
        {mapas.map((m) => opcao(m, m))}
      </div>
      {achados.length === 0 ? (
        <div className="sem-grafico vod-nada">
          <p>{t(V.nenhum)}</p>
          {lista.length === 0 && temFiltro(filtros) && <Botao onClick={limparFiltros}>{t(F.limpar)}</Botao>}
        </div>
      ) : (
        <>
          <div className="vod-linha vod-topo" aria-hidden="true">
            <span className="vod-t-mapa">{t(V.mapa)}</span>
            <span>{t(V.adversario)}</span>
            <span>{t(V.data)}</span>
            <span>{t(V.tier)}</span>
            <span className="atk">{t(V.ataque)}</span>
            <span className="def">{t(V.defesa)}</span>
            <span className="vod-t-res">{t(V.resultado)}</span>
            <span className="vod-t-ver">{t(V.vod)}</span>
          </div>
          <ol className="vod-lista">
            {achados.slice(0, quantos).map((j) => (
              <UmVod key={j.linha} jogo={j} rounds={enderecoDoScrim(dados, busca, j)} />
            ))}
          </ol>
          {achados.length > quantos && (
            <div className="mais">
              <Botao onClick={() => setQuantos((n) => n + POR_VEZ)}>{t(V.mais)}</Botao>
              <span className="nota">{t(V.mostrando, { a: quantos, b: achados.length })}</span>
            </div>
          )}
        </>
      )}
    </section>
  );
}
