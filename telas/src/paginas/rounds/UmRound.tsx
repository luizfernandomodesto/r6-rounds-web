/** Um round aberto: o vídeo, as kills e mortes em ordem (Kill Timings) e a linha dele na Round Data. */
import { type MouseEvent, type ReactNode, useMemo } from 'react';
import { linkSeguro } from '../../../../shared/colunas';
import { lanceDaAbertura } from '../../../../shared/painel/src/analises/duelos.ts';
import { type LanceDoRound, linhaDoTempo } from '../../../../shared/painel/src/analises/index.ts';
import { bombCurto, type Dados, formatarDia, type Round } from '../../../../shared/painel/src/index.ts';
import { AvatarDoJogador } from '../../componentes/Avatar';
import { Cabeca } from '../../componentes/Cabeca';
import { classes } from '../../componentes/classes';
import { Dobra } from '../../componentes/Dobra';
import { Vazio } from '../../componentes/Estados';
import { IconeAnterior, IconePlay, IconeProximo, IconeVolta } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { Operador } from '../../componentes/Operador';
import { useT } from '../../nucleo/lingua';
import { cliqueDeDentro, useEndereco } from '../../nucleo/rota';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { rounds as T } from '../../textos/rounds';
import { strats as S } from '../../textos/strats';
import { LinkDoVideo, tituloDoVideo } from '../../video/LinkDoVideo';
import { EnvioParado, Rodape } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { acharRound, deOndeVeio, enderecoDaLista, enderecoDoRound, vizinhos } from './contas';
import { SEM, useQuando, Ver } from './Linhas';
import { irParaOutroRound, voltarParaALista } from './memoria';
import { StratComSeta } from './StratComSeta';

export function UmRound({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { busca } = useEndereco();
  const i = useMemo(() => acharRound(dados, new URLSearchParams(busca)), [dados, busca]);
  const volta = enderecoDaLista(busca);
  const de = deOndeVeio(busca);
  const { ve, abre } = useVisao();
  const voltar = abre(volta) && (
    <a
      className="link voltar"
      href={volta}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        if (!cliqueDeDentro(e)) return;
        e.preventDefault();
        voltarParaALista(volta);
      }}
    >
      <IconeVolta />
      {t(de ? S.titulo : T.titulo)}
    </a>
  );
  if (i === null) return <Vazio titulo={t(T.naoAchado)} acao={voltar} />;
  const r = dados.rounds[i]!;
  const { anterior, proximo } = vizinhos(dados, i);
  const ir = (j: number) => irParaOutroRound(enderecoDoRound(busca, dados.rounds[j]!, de));

  return (
    <>
      <Cabeca
        antes={voltar}
        titulo={t(T.tituloDoRound, { mapa: r.mapa, n: r.numero ?? '?' })}
        sub={
          <>
            {formatarDia(r.dia)} {r.adversario && t(T.contra, { nome: r.adversario })}
          </>
        }
        lado={
          (anterior !== null || proximo !== null) && (
            <div className="um-vizinhos">
              <button type="button" className="botao suave" disabled={anterior === null} onClick={() => anterior !== null && ir(anterior)}>
                <IconeAnterior />
                {t(T.anterior)}
              </button>
              <button type="button" className="botao suave" disabled={proximo === null} onClick={() => proximo !== null && ir(proximo)}>
                {t(T.proximo)}
                <IconeProximo />
              </button>
            </div>
          )
        }
      />
      <EnvioParado conferidaEm={conferidaEm} />
      {ve('round.destaque') && <Destaque dados={dados} r={r} />}
      {(ve('round.linhaDoTempo') || ve('round.dados')) && (
        <div className="um-grade">
          {ve('round.linhaDoTempo') && <KillsEMortes dados={dados} i={i} />}
          {ve('round.dados') && <DadosDoRound dados={dados} r={r} />}
        </div>
      )}
      <Rodape semSelo conferidaEm={conferidaEm} />
    </>
  );
}

const nomeDo = (dados: Dados, jogador: number | null): string => (jogador === null ? '' : (dados.jogadores[jogador]?.nome ?? ''));

const JogadorComFoto = ({ dados, p }: { dados: Dados; p: number }) => (
  <span className="com-foto">
    <AvatarDoJogador nome={nomeDo(dados, p)} indice={p} tamanho="mini" />
    {nomeDo(dados, p)}
  </span>
);

/** O resultado, o que foi o round e o botão do vídeo. */
function Destaque({ dados, r }: { dados: Dados; r: Round }) {
  const t = useT();
  const video = linkSeguro(r.url);
  const itens: [string, ReactNode][] = [
    [t(T.lado), r.lado ? t(r.lado === 'atk' ? I.ataque : I.defesa) : SEM],
    [t(T.bomb), bombCurto(r.bomb) || SEM],
    [t(T.strat), r.strat ? <StratComSeta key="s" s={r} /> : SEM],
  ];
  if (r.duelo) itens.push([t(r.duelo === 'OPK' ? T.opk : T.opd), r.duelista === null ? SEM : <JogadorComFoto key="d" dados={dados} p={r.duelista} />]);
  return (
    <section className="principal um-destaque" aria-label={t(T.resultado)}>
      <Miniatura mapa={r.mapa} tamanho="grande" />
      <p className={classes('um-res', r.resultado === 'W' && 'ganho', r.resultado === 'L' && 'perdido')}>
        {t(r.resultado === 'W' ? T.ganho : r.resultado === 'L' ? T.perdido : T.semResultado)}
      </p>
      <dl className="um-chips">
        {itens.map(([nome, valor]) => (
          <div key={nome}>
            <dt>{nome}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      {video && (
        <LinkDoVideo className="botao um-ver" url={video} titulo={tituloDoVideo(r)}>
          <IconePlay />
          {t(T.assistirRound)}
        </LinkDoVideo>
      )}
    </section>
  );
}

/** As linhas da Kill Timings deste round, em ordem de tempo quando dá para saber a ordem. */
function KillsEMortes({ dados, i }: { dados: Dados; i: number }) {
  const t = useT();
  const quando = useQuando();
  const r = dados.rounds[i]!;
  const linha = useMemo(() => linhaDoTempo(dados, i), [dados, i]);
  const abertura = lanceDaAbertura(dados, linha);

  const quemE = (l: LanceDoRound): string => {
    if (l.jogador !== null) return nomeDo(dados, l.jogador);
    if (l.tipo === 'plant' && r.lado === 'def') return t(T.plantDoAdversario);
    return l.quem || SEM;
  };

  return (
    <section className="cartao um-tempo">
      <div className="cab">
        <h2>{t(T.killsEMortesTitulo)}</h2>
      </div>
      {linha.lances.length === 0 ? (
        <p className="sem-grafico">{t(T.semKillsNosDados)}</p>
      ) : (
        <>
          {!linha.ordem && <p className="nota um-aviso">{t(T.ordemDesconhecida)}</p>}
          {linha.ordem && !linha.contagem && <p className="nota um-aviso">{t(T.vivosDesconhecidos)}</p>}
          <ol>
            <li className="lt cab-lista" aria-hidden="true">
              <span className="c-hora">{t(T.relogioDoLance)}</span>
              <span className="c-tipo" />
              <span className="c-jog" />
              <span className="c-sit">{t(T.antesDoLance)}</span>
              <span className="c-duelo" />
              <span className="c-ver" />
            </li>
            {linha.lances.map((l) => {
              const dif = l.nos === null || l.eles === null ? null : l.nos - l.eles;
              const quem = quemE(l);
              const tipo = l.tipo === 'kill' ? T.kill : l.tipo === 'morte' ? T.morte : T.plant;
              return (
                <li key={l.evento} className="lt">
                  <span className="c-hora">{quando(l.relogio, l.posPlant)}</span>
                  <span className="c-tipo">
                    <span className={classes('evento', l.tipo === 'kill' && 'bom', l.tipo === 'morte' && 'ruim', l.tipo === 'plant' && 'plant')}>{t(tipo)}</span>
                  </span>
                  <span className="c-jog">
                    {l.jogador !== null && <AvatarDoJogador nome={quem} indice={l.jogador} tamanho="mini" />}
                    <span className="nome-jog">
                      {quem}
                      {l.oponente && l.tipo !== 'plant' && <small>{t(l.tipo === 'kill' ? T.matou : T.morreuPara, { x: l.oponente })}</small>}
                    </span>
                  </span>
                  <span className={classes('c-sit', dif !== null && (dif > 0 ? 'bom' : dif < 0 ? 'ruim' : 'igual'))}>{dif === null ? '' : `${l.nos}v${l.eles}`}</span>
                  <span className="c-duelo">{l === abertura && <span className={classes('duelo-tag', r.duelo === 'OPK' ? 'bom' : 'ruim')}>{t(T.primeiro)}</span>}</span>
                  <span className="c-ver">
                    <Ver url={l.url || r.url} rotulo={t(T.assistirEm, { quem, quando: quando(l.relogio, l.posPlant) })} titulo={tituloDoVideo(r, `${quem} ${quando(l.relogio, l.posPlant)}`)} />
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}

/** O que a linha do round na Round Data tem além do que já está em cima: tier, bans e o round de cada jogador. */
function DadosDoRound({ dados, r }: { dados: Dados; r: Round }) {
  const t = useT();
  const operadorAqui = r.operadores.some((o) => o && o !== '?');
  // quem é banido no nosso ataque é defensor; o adversário bane do lado em que estamos
  const lado = r.lado || 'atk';
  const contra = lado === 'atk' ? 'def' : 'atk';
  const bans = (lista: readonly string[], deles: 'atk' | 'def') =>
    lista.some(Boolean) ? (
      <span className="um-bans">
        {lista.map((ban, i) => ban && <Operador key={i} operador={ban} lado={deles} />)}
      </span>
    ) : (
      SEM
    );
  const itens: [string, ReactNode][] = [
    [t(T.tier), r.tier === null ? SEM : String(r.tier)],
    [t(T.bansDoTime), bans(r.bans.nossos, contra)],
    [t(T.bansDoAdversario), bans(r.bans.deles, lado)],
  ];
  return (
    <Dobra classe="um-dados" titulo={t(T.dadosDoRound)} resumo={t(T.resumoDosDados)}>
      <dl className="ficha ficha-round">
        {itens.map(([nome, valor]) => (
          <div key={nome}>
            <dt>{nome}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      <div className="rolagem">
        <table className="strats numeros">
          <caption className="so-leitor">{t(T.porJogador)}</caption>
          <thead>
            <tr>
              <th scope="col">{t(T.jogador)}</th>
              <th scope="col" className="n">
                {t(T.soKills)}
              </th>
              <th scope="col" className="n">
                {t(T.morreu)}
              </th>
              <th scope="col" className="n">
                {t(r.lado === 'atk' ? T.plant : r.lado === 'def' ? T.defuse : T.objetivo)}
              </th>
              <th scope="col" className="n">
                {t(T.umContraX)}
              </th>
              {operadorAqui && <th scope="col">{t(T.operador)}</th>}
            </tr>
          </thead>
          <tbody>
            {dados.jogadores.map((j, p) => (
              <tr key={j.nome}>
                <th scope="row">
                  <JogadorComFoto dados={dados} p={p} />
                </th>
                <td className="n">{r.kills[p] ?? SEM}</td>
                <td className="n">{r.mortes[p] ? t(T.sim) : SEM}</td>
                <td className="n">{r.objetivos[p] || SEM}</td>
                <td className="n">{r.umContraX[p] || SEM}</td>
                {operadorAqui && <td>{r.operadores[p] && r.operadores[p] !== '?' ? <Operador operador={r.operadores[p]} lado={lado} /> : SEM}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!operadorAqui && <p className="nota">{t(T.semOperador)}</p>}
    </Dobra>
  );
}
