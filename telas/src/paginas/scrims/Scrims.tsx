/** Todos os scrims: placar, metades, bans e o vídeo. Do mais novo para o mais antigo. */
import { useMemo, useState } from 'react';
import { linkSeguro } from '../../../../shared/colunas';
import { adversariosDoPeriodo, type BansDaMetade, type Dados, formatarDia, type MapaJogado, tabelaDeMapas } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Vazio } from '../../componentes/Estados';
import { Filtros } from '../../componentes/Filtros';
import { IconePlay, IconeVolta } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { Placar } from '../../componentes/Placar';
import { CAMINHOS } from '../../nucleo/destinos';
import { type FiltrosComuns, paraAsContas, semEscolhaDeTime, soComuns } from '../../nucleo/filtros';
import { placar } from '../../nucleo/formatos';
import { useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { enderecoDoScrim } from '../../nucleo/scrim';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { scrims as S } from '../../textos/scrims';
import { EnvioParado, Rodape, Selo } from '../comuns/Atualizado';
import { maisNovosPrimeiro } from '../inicio/contas';
import type { PaginaDeDados } from '../inicio/Inicio';

export const POR_VEZ = 30;

/** Sem escolha de tier nem de adversário, a lista mostra tudo, até o mapa ainda sem tier na planilha. */
export function scrimsDaLista(dados: Dados, f: FiltrosComuns): MapaJogado[] {
  const filtro = paraAsContas(f);
  return maisNovosPrimeiro(tabelaDeMapas(dados, semEscolhaDeTime(f) ? { inicio: filtro.inicio, fim: filtro.fim } : filtro));
}

const nomes = (bans: readonly string[]) => bans.filter(Boolean);
export const temBans = (b: BansDaMetade): boolean => nomes(b.nossos).length + nomes(b.deles).length > 0;

function Bans({ titulo, cor, bans }: { titulo: string; cor: 'atk' | 'def'; bans: BansDaMetade }) {
  const t = useT();
  if (!temBans(bans)) return null;
  return (
    <div className="bans-metade">
      <h3 className={cor}>{titulo}</h3>
      <dl>
        {(
          [
            [t(S.time), nomes(bans.nossos)],
            [t(S.adversario), nomes(bans.deles)],
          ] as const
        ).map(([quem, lista]) => (
          <div key={quem}>
            <dt>{quem}</dt>
            <dd>{lista.length ? lista.map((b, i) => <span key={`${b}-${i}`}>{b}</span>) : '-'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function UmScrim({ jogo, rounds }: { jogo: MapaJogado; rounds: string | null }) {
  const t = useT();
  const mapa = jogo.mapa || t(S.semMapa);
  const dia = jogo.dia === null ? t(S.semData) : formatarDia(jogo.dia);
  const video = linkSeguro(jogo.link);
  const bans = temBans(jogo.bansAtk) || temBans(jogo.bansDef);
  return (
    <li>
      <div className="linha-item">
        <Miniatura mapa={jogo.mapa} />
        <span className="u-nome">
          <strong>
            {rounds ? (
              <Link className="abre-round" para={rounds} aria-label={t(S.abrirRounds, { mapa, dia })}>
                {mapa}
              </Link>
            ) : (
              mapa
            )}
          </strong>
          <span>{jogo.adversario ? t(I.contra, { nome: jogo.adversario, dia }) : dia}</span>
        </span>
        <Placar jogo={jogo} />
        {video ? (
          <a className="ver" href={video} target="_blank" rel="noopener noreferrer" aria-label={t(S.abrirVideo, { mapa, dia })} title={t(S.video)}>
            <IconePlay />
          </a>
        ) : (
          <span className="ver vazio-ver" title={t(S.semVideo)}>
            <span className="so-leitor">{t(S.semVideo)}</span>
          </span>
        )}
      </div>
      <details className="s-bans">
        <summary>{t(S.detalhes)}</summary>
        <div className="s-detalhes">
          <p className="s-metades">
            {jogo.atk && (
              <span className="atk">
                {t(I.ataque)} {placar(jogo.atk.nos, jogo.atk.eles)}
              </span>
            )}
            {jogo.def && (
              <span className="def">
                {t(I.defesa)} {placar(jogo.def.nos, jogo.def.eles)}
              </span>
            )}
          </p>
          {bans ? (
            <div className="bans">
              <Bans titulo={t(S.noAtaque)} cor="atk" bans={jogo.bansAtk} />
              <Bans titulo={t(S.naDefesa)} cor="def" bans={jogo.bansDef} />
            </div>
          ) : (
            <p className="nota">{t(S.semBans)}</p>
          )}
        </div>
      </details>
    </li>
  );
}

export function Scrims({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { busca } = useEndereco();
  const { filtros, limpar } = useFiltrosComuns();
  const lista = useMemo(() => scrimsDaLista(dados, filtros), [dados, filtros]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, paraAsContas(filtros)), [dados, filtros]);
  const [quantos, setQuantos] = useState(POR_VEZ);
  // filtro novo: volta para o começo da lista
  const [chave, setChave] = useState(busca);
  if (chave !== busca) {
    setChave(busca);
    setQuantos(POR_VEZ);
  }

  return (
    <>
      <Cabeca
        antes={
          <Link className="link voltar" para={CAMINHOS.inicio + soComuns(busca)}>
            <IconeVolta />
            {t(I.titulo)}
          </Link>
        }
        titulo={t(S.titulo)}
        sub={
          <>
            {lista.length === 1 ? t(I.umScrim) : t(S.quantos, { n: lista.length })} <Selo conferidaEm={conferidaEm} />
          </>
        }
        lado={<Filtros adversarios={adversarios} />}
      />
      <EnvioParado conferidaEm={conferidaEm} />
      {lista.length === 0 ? (
        <Vazio titulo={t(I.semNada)} acao={<Botao onClick={limpar}>{t(F.limpar)}</Botao>} />
      ) : (
        <section className="cartao lista-scrims ultimos">
          <ol>
            {lista.slice(0, quantos).map((j) => (
              <UmScrim key={j.linha} jogo={j} rounds={enderecoDoScrim(dados, busca, j)} />
            ))}
          </ol>
          {lista.length > quantos && (
            <div className="mais">
              <Botao onClick={() => setQuantos((n) => n + POR_VEZ)}>{t(S.maisScrims)}</Botao>
              <span className="nota">{t(S.mostrando, { a: quantos, b: lista.length })}</span>
            </div>
          )}
        </section>
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} />
    </>
  );
}
