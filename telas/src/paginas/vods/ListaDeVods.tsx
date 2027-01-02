import { Fragment, useId, useMemo, useRef, useState } from 'react';
import { linkSeguro } from '../../../../shared/colunas';
import { type BansDaMetade, type Dados, formatarDia, type MapaJogado, type Placar as Metade } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeBusca, IconeChevron, IconeFechar, IconeOlho, IconePlay, IconeSeta } from '../../componentes/Icones';
import { LogoDoTime } from '../../componentes/LogoDoTime';
import { Miniatura } from '../../componentes/Miniatura';
import { LogoDoOperador, Operador, useNomeDoBan } from '../../componentes/Operador';
import { Placar } from '../../componentes/Par';
import { useT } from '../../nucleo/lingua';
import { useTeamDisplayName } from '../../nucleo/logos';
import { Link, useEndereco } from '../../nucleo/rota';
import { ehDeFora } from '../../nucleo/pool';
import { enderecoDoScrim } from '../../nucleo/scrim';
import { useEu } from '../../nucleo/sessao';
import { inicio as I } from '../../textos/inicio';
import { vods as V } from '../../textos/vods';
import { LinkDoVideo } from '../../video/LinkDoVideo';
import { CardDoScrim } from './CardDoScrim';
import { type ControleDeVods, ladoDosBans, TituloDaColuna, useTituloDaColuna } from './ColunaDeVod';
import { FolhaDeVods, useResumoDaColuna } from './FolhaDeVods';
import { TimesDaLiga } from './TimesDaLiga';
import { useEscolhaDeVods } from './useEscolhaDeVods';
import { bansDaColuna, buscarVods, COLUNAS, type ColunaDeVod, ehDeBans, type EscolhaDeVods, nomesDasChaves, SEM_ESCOLHA } from './vods';

const POR_VEZ = 30;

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
        {metade && <b><Placar nos={metade.nos} eles={metade.eles} /></b>}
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

/**
 * Os bans de um bloco, só com as logos; a sigla aparece com o mouse em cima. Para leitor de tela, o nome da coluna e as siglas.
 * As logos ficam por cima do link da linha (senão a sigla não apareceria), então levam elas mesmas aos rounds.
 */
function BansDaLinha({ jogo, coluna, rounds }: { jogo: MapaJogado; coluna: ColunaDeVod; rounds: string | null }) {
  const tituloDe = useTituloDaColuna();
  const nomeDo = useNomeDoBan();
  const lista = bansDaColuna(jogo, coluna);
  const logos = (lista.length ? lista : ['-']).map((b, i) => <LogoDoOperador key={`${b}-${i}`} operador={b} lado={ladoDosBans(coluna)} comDica />);
  return (
    <span className="vod-bans so-larga">
      <span className="so-leitor">
        {tituloDe(coluna, true)}: {(lista.length ? lista : ['-']).map(nomeDo).join(', ')}
      </span>
      {rounds ? (
        <Link className="vod-logos" para={rounds} tabIndex={-1} aria-hidden="true">
          {logos}
        </Link>
      ) : (
        <span className="vod-logos">{logos}</span>
      )}
    </span>
  );
}

/**
 * Uma linha; o botão da direita abre o vídeo. Na tela larga ela mostra tudo, e um clique em qualquer lugar leva aos rounds. Onde os bans não
 * cabem (celular e janela estreita), tocar nela abre os bans e o atalho para os rounds. `comCard`: o olho ao lado do vídeo abre o card.
 */
function UmVod({ dados, jogo, rounds, comCard }: { dados: Dados; jogo: MapaJogado; rounds: string | null; comCard: boolean }) {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [card, setCard] = useState(false);
  const tituloDe = useTituloDaColuna();
  const { atk, def, resultado } = jogo;
  const mapa = jogo.mapa || t(V.semMapa);
  const dia = jogo.dia === null ? t(V.semData) : formatarDia(jogo.dia);
  const video = linkSeguro(jogo.link);
  const semNome = t(I.semAdversario);
  return (
    <li className={classes('vod', aberto && 'aberto')}>
      <div className="vod-linha">
        <span className="vod-dia">{dia}</span>
        <span className="vod-adv">
          <LogoDoTime time={jogo.adversario} />
          <span>{nomeDe(jogo.adversario) || semNome}</span>
        </span>
        <Miniatura mapa={jogo.mapa} />
        <button type="button" className="vod-abre" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((a) => !a)}>
          <strong>{mapa}</strong>
          <IconeChevron />
        </button>
        {rounds ? (
          <Link className="link-linha vod-nome so-larga" para={rounds} title={t(V.verRounds)} aria-label={t(V.roundsDe, { mapa, dia })}>
            {mapa}
          </Link>
        ) : (
          <strong className="vod-nome so-larga">{mapa}</strong>
        )}
        <span className="vod-tier">{jogo.tier ?? '-'}</span>
        <span className="vod-atk">
          <span className="so-leitor">{tituloDe('atk')}: </span>
          {atk ? (
            <span className="u-placar">
              <Placar nos={atk.nos} eles={atk.eles} />
            </span>
          ) : (
            '-'
          )}
        </span>
        <BansDaLinha jogo={jogo} coluna="atkNossos" rounds={rounds} />
        <BansDaLinha jogo={jogo} coluna="atkDeles" rounds={rounds} />
        <span className="vod-def">
          <span className="so-leitor">{tituloDe('def')}: </span>
          {def ? (
            <span className="u-placar">
              <Placar nos={def.nos} eles={def.eles} />
            </span>
          ) : (
            '-'
          )}
        </span>
        <BansDaLinha jogo={jogo} coluna="defNossos" rounds={rounds} />
        <BansDaLinha jogo={jogo} coluna="defDeles" rounds={rounds} />
        <span className="vod-res">
          {atk && def && (
            <span className="u-placar">
              <Placar nos={atk.nos + def.nos} eles={atk.eles + def.eles} />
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
          <LinkDoVideo className="vod-ver" url={video} aria-label={t(V.abrirVideo, { mapa, dia })}>
            <IconePlay />
            <span>{t(V.assistir)}</span>
          </LinkDoVideo>
        ) : (
          <span className="vod-sem">{t(V.semVideo)}</span>
        )}
        {comCard && (
          <button type="button" className="vod-olho" title={t(V.verCard)} aria-label={t(V.cardDe, { mapa, dia })} onClick={() => setCard(true)}>
            <IconeOlho />
          </button>
        )}
      </div>
      {comCard && card && <CardDoScrim dados={dados} jogo={jogo} aoFechar={() => setCard(false)} />}
      <div className="vod-mais" id={id} hidden={!aberto}>
        {aberto && (
          <>
            <div className="bans">
              <Bans titulo={t(V.noAtaque)} lado="atk" bans={jogo.bansAtk} metade={atk} />
              <Bans titulo={t(V.naDefesa)} lado="def" bans={jogo.bansDef} metade={def} />
            </div>
            {rounds && (
              <Link some className="link" para={rounds}>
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

/** O que está filtrado nas colunas, em etiquetas que saem com um toque. */
function Filtrados({ controle, aoTirar }: { controle: ControleDeVods; aoTirar: () => void }) {
  const t = useT();
  const tituloDe = useTituloDaColuna();
  const resumoDe = useResumoDaColuna(controle);
  const { escolha } = controle;
  // o botão tocado some: o foco vai para quantos scrims sobraram
  const mudar = (filtros: EscolhaDeVods['filtros']) => {
    controle.mudar({ filtros });
    aoTirar();
  };
  const ligadas = COLUNAS.filter((c) => escolha.filtros[c]?.length);
  if (!ligadas.length) return null;
  return (
    <ul className="vod-filtrados">
      {ligadas.map((c) => {
        const nome = tituloDe(c, true);
        return (
          <li key={c}>
            <button type="button" aria-label={t(V.tirarFiltro, { nome: `${nome}, ${resumoDe(c).texto}` })} onClick={() => mudar({ ...escolha.filtros, [c]: [] })}>
              <span>
                {nome}: <b>{resumoDe(c).mostrar}</b>
              </span>
              <IconeFechar />
            </button>
          </li>
        );
      })}
      <li>
        <button type="button" className="link" onClick={() => mudar(SEM_ESCOLHA.filtros)}>
          {t(V.limparTudo)}
        </button>
      </li>
    </ul>
  );
}

interface Props {
  dados: Dados;
  /** Todos os scrims, do mais novo para o mais antigo. */
  lista: MapaJogado[];
}

/** Um mapa jogado por linha, com o vídeo dele. Cada coluna filtra e ordena, como na planilha. */
export function ListaDeVods({ dados, lista }: Props) {
  const t = useT();
  const { busca } = useEndereco();
  // só o administrador; em View As a função da conta é a que ele está vendo, e o olho some junto
  const comCard = useEu().pessoa.papel === 'admin';
  const [escolha, mudar] = useEscolhaDeVods();
  const [quantos, setQuantos] = useState(POR_VEZ);

  const contagem = useRef<HTMLSpanElement>(null);
  const focarNaContagem = () => contagem.current?.focus({ preventScroll: true });

  const nomeDe = useTeamDisplayName();
  const nomes = useMemo(() => nomesDasChaves(lista, nomeDe), [lista, nomeDe]);
  const temDeFora = useMemo(() => lista.some((j) => ehDeFora(j.mapa)), [lista]);
  const achados = useMemo(() => buscarVods(lista, escolha, undefined, nomes), [lista, escolha, nomes]);
  const controle: ControleDeVods = { lista, temDeFora, nomes, escolha, mudar };
  const temEscolha = COLUNAS.some((c) => escolha.filtros[c]?.length);
  // escolha nova: volta para o começo da lista
  const chave = JSON.stringify([escolha.texto.trim(), escolha.ordem, escolha.filtros]);
  const [vista, setVista] = useState(chave);
  if (vista !== chave) {
    setVista(chave);
    setQuantos(POR_VEZ);
  }

  const { texto } = escolha;

  return (
    <section className={classes('cartao g-vods', comCard && 'com-olho')} aria-label={t(V.lista)}>
      <div className="vod-alto">
        <div className="vod-barra">
          <div className="vod-busca entrada">
            <IconeBusca />
            <input type="search" value={texto} placeholder={t(V.buscar)} aria-label={t(V.buscar)} maxLength={80} autoComplete="off" onChange={(e) => mudar({ texto: e.target.value })} />
            {texto && (
              <button type="button" aria-label={t(V.limparBusca)} onClick={() => mudar({ texto: '' })}>
                <IconeFechar />
              </button>
            )}
          </div>
          <FolhaDeVods controle={controle} quantos={achados.length} />
        </div>
        <TimesDaLiga controle={controle} />
        <span ref={contagem} className="nota vod-quantos" role="status" tabIndex={-1}>
          {achados.length === 1 ? t(I.umScrim) : t(I.scrims, { n: achados.length })}
        </span>
      </div>
      <div className="vod-preso">
        {lista.length > 0 && (
          <div className="vod-linha vod-topo" role="group" aria-label={t(V.filtrarEOrdenar)}>
            {COLUNAS.map((c, i) => (
              <TituloDaColuna key={c} coluna={c} controle={controle} aDireita={i > COLUNAS.length / 2} {...(ehDeBans(c) && { classe: 'so-larga' })} />
            ))}
            <span className="vod-t-ver" aria-hidden="true">
              {t(V.vod)}
            </span>
          </div>
        )}
        {/* embaixo dos títulos: marcar a primeira caixinha não empurra o balão que está aberto */}
        <Filtrados controle={controle} aoTirar={focarNaContagem} />
      </div>
      {achados.length === 0 ? (
        <div className="sem-grafico vod-nada">
          <p>{t(V.nenhum)}</p>
          {temEscolha && (
            <Botao
              onClick={() => {
                mudar({ filtros: SEM_ESCOLHA.filtros, texto: '' });
                focarNaContagem();
              }}
            >
              {t(V.limparTudo)}
            </Botao>
          )}
        </div>
      ) : (
        <>
          <ol className="vod-lista">
            {achados.slice(0, quantos).map((j) => (
              <UmVod key={j.linha} dados={dados} jogo={j} rounds={enderecoDoScrim(dados, busca, j)} comCard={comCard} />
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
