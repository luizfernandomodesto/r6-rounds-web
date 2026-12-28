/**
 * A tabela completa, para o analista e a comissão: o Round Tracker como a planilha mostra, e a Round Data e a Kill
 * Timings cruas, com os mesmos filtros da lista. Linhas mais novas primeiro.
 */
import { type ReactNode, type RefObject, useMemo } from 'react';
import { chaveDoTitulo, linkSeguro } from '../../../../shared/colunas';
import type { TabelaCrua } from '../../../../shared/contrato';
import { eventosPorRound } from '../../../../shared/painel/src/analises/index.ts';
import { bombCurto, type FiltroBase, formatarDia, painelRoundTracker } from '../../../../shared/painel/src/index.ts';
import { AvatarDoJogador } from '../../componentes/Avatar';
import { Botao } from '../../componentes/Botao';
import { IconeVolta } from '../../componentes/Icones';
import { Operador } from '../../componentes/Operador';
import { Seg } from '../../componentes/Seg';
import { Topo } from '../../componentes/Topo';
import { CAMINHOS } from '../../nucleo/destinos';
import { paraAsContas, semEscolhaDeTime, temFiltro } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { Link, navegar, useEndereco } from '../../nucleo/rota';
import { useFiltroDaPagina, useFiltrosComuns } from '../../nucleo/useFiltros';
import { usePool } from '../../nucleo/usePool';
import { useVisao } from '../../nucleo/visao';
import { filtros as F } from '../../textos/filtros';
import { rounds as T } from '../../textos/rounds';
import { tituloDoVideo } from '../../video/LinkDoVideo';
import { EnvioParado, Rodape, Selo } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { useAdversarios, useFiltrosDeRounds } from './Comum';
import { comResultado, dosBombs, roundsDosFiltros } from './contas';
import { SEM, Ver } from './Linhas';
import { useLinhasDaLista } from './memoria';
import { StratComSeta } from './StratComSeta';

const ABAS = ['tracker', 'rounds', 'eventos'] as const;
type Aba = (typeof ABAS)[number];
const NOME_DA_ABA = { tracker: T.abaRoundTracker, rounds: T.abaRoundData, eventos: T.abaKillTimings } as const;
/** Tabela larga e comprida: menos linhas por vez que as listas. */
const VEZES = 2;

export function Tabelas({ dados, tabelas, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { busca } = useEndereco();
  const { filtros } = useFiltrosComuns();
  const [abaPedida, mudarAba] = useFiltroDaPagina('aba');
  const { escolhidos: mapasEscolhidos } = usePool();
  const { ve } = useVisao();
  const primeira = ABAS.find((a) => ve(`tabela.${a}`)) ?? 'tracker';
  const aba: Aba = ABAS.find((a) => a === abaPedida && ve(`tabela.${a}`)) ?? primeira;
  const { valores, extras, scrim } = useFiltrosDeRounds(dados, aba === 'tracker' ? 'tracker' : 'rounds');
  const { linhas, mais, abrir, caixa } = useLinhasDaLista();
  const adversarios = useAdversarios(dados);
  const { mapa, lado, res, bomb, strat } = valores;

  // "Voltar": os filtros valem nas duas telas
  const volta = new URLSearchParams(busca);
  volta.delete('aba');

  const escolhidos = useMemo(
    () => comResultado(dados, roundsDosFiltros(dados, filtros, { mapa, lado, bomb, strat }, scrim?.rounds ?? null), res),
    [dados, filtros, mapa, lado, res, bomb, strat, scrim],
  );
  // os mapas não contam: os dados e as abas já chegam só com os escolhidos
  const semFiltro = !lado && !res && !bomb && !strat && !scrim && !temFiltro({ ...filtros, foraDoPool: false });

  const tracker = useMemo(() => {
    if (aba !== 'tracker') return [];
    // o Round Tracker da planilha não tem filtro de tier
    const base: FiltroBase = { ...paraAsContas(filtros) };
    delete base.tiers;
    let todas = painelRoundTracker(dados, { ...base, mapa, lado, strat }).rounds.filter(dosBombs(bomb));
    if (scrim) {
      const linhas = new Set([...scrim.rounds].map((i) => dados.rounds[i]!.linha));
      todas = todas.filter((r) => linhas.has(r.linha));
    }
    return res ? todas.filter((r) => r.wl === res) : todas;
  }, [aba, dados, filtros, mapa, lado, bomb, strat, res, scrim]);

  const cruas = useMemo(() => {
    if (aba === 'tracker') return null;
    const tabela = aba === 'rounds' ? tabelas.rounds : tabelas.eventos;
    if (semFiltro) return lerCrua(tabela);
    const numeros =
      aba === 'rounds'
        ? escolhidos.map((i) => dados.rounds[i]!.linha)
        : (() => {
            const porRound = eventosPorRound(dados);
            return escolhidos.flatMap((i) => (porRound[i] ?? []).map((n) => dados.eventos[n]!.linha));
          })();
    return lerCrua(tabela, new Set(numeros));
  }, [aba, tabelas, dados, escolhidos, semFiltro]);

  const total = aba === 'tracker' ? tracker.length : (cruas?.linhas.length ?? 0);
  const quantas = linhas * VEZES;
  const abas = ABAS.filter((a) => ve(`tabela.${a}`));

  return (
    <>
      <Topo
        tela={t(T.tabelaCompleta)}
        sub={
          <>
            <Link some className="link voltar" para={`${CAMINHOS.rounds}${volta.toString() ? `?${volta.toString()}` : ''}`}>
              <IconeVolta />
              {t(T.titulo)}
            </Link>
            {t(T.maisNovasPrimeiro)} <Selo conferidaEm={conferidaEm} />
          </>
        }
        adversarios={adversarios}
        extras={extras}
        troca={
          abas.length > 1 && (
            <Seg rotulo={t(T.abas)} classe="troca" opcoes={abas.map((a) => ({ valor: a, nome: t(NOME_DA_ABA[a]) }))} valor={aba} aoMudar={(a) => mudarAba(a === primeira ? '' : a)} />
          )
        }
      />
      <EnvioParado conferidaEm={conferidaEm} />
      {aba === 'tracker' && !semEscolhaDeTime(filtros) && !filtros.porAdversario && <p className="nota um-aviso">{t(T.semTier)}</p>}
      <section className="cartao completa">
        {total === 0 ? (
          <div className="sem-nada">
            <p>{t(T.semLinhas)}</p>
            {(!semFiltro || mapasEscolhidos.length > 0) && <Botao onClick={() => navegar(CAMINHOS.tabelaDeRounds + (abaPedida ? `?aba=${abaPedida}` : ''), { trocar: true })}>{t(F.limpar)}</Botao>}
          </div>
        ) : aba === 'tracker' ? (
          <Grade
            caixa={caixa}
            titulos={[t(T.data), t(T.adversario), t(T.round), t(T.mapa), t(T.lado), t(T.bomb), t(T.strat), t(T.resultado), t(T.link)]}
            linhas={tracker.slice(0, quantas).map((r) => ({
              chave: r.linha,
              celulas: [
                formatarDia(r.dia),
                r.adversario,
                r.numero ?? SEM,
                r.mapa,
                r.lado ? r.lado.toUpperCase() : SEM,
                bombCurto(r.bomb),
                <StratComSeta key="s" s={r} ir={abrir} semTier />,
                r.situacao === 'normal' ? r.wl : r.wl || r.situacao,
                <Ver key="v" url={r.url} rotulo={t(T.assistirDeNovo, { mapa: r.mapa, n: r.numero ?? '?', dia: formatarDia(r.dia) })} titulo={tituloDoVideo(r)} />,
              ],
            }))}
          />
        ) : (
          <Grade caixa={caixa} titulos={cruas!.titulos} linhas={cruas!.linhas.slice(0, quantas).map((l) => ({ chave: l.linha, celulas: celulasCruas(cruas!.titulos, l.celulas, dados.jogadores.map((j) => j.nome)) }))} />
        )}
        {total > 0 && (
          <div className="pe-lista">
            <span>{t(T.linhas, { a: Math.min(quantas, total), b: total })}</span>
            {total > quantas && <Botao onClick={mais}>{t(T.mostrarMais)}</Botao>}
          </div>
        )}
      </section>
      <Rodape conferidaEm={conferidaEm} />
    </>
  );
}

/** Os links viram "Assistir"; personagem e jogador ganham a logo e a foto (pedido do analista); o resto aparece como está na planilha. */
function celulasCruas(titulos: readonly string[], valores: readonly string[], jogadores: readonly string[]): ReactNode[] {
  const chaves = titulos.map(chaveDoTitulo);
  const daDefesa = /^def/i.test(valores[chaves.findIndex((c) => c === 'side' || c === 'lado')]?.trim() ?? '');
  const [lado, contra] = daDefesa ? (['def', 'atk'] as const) : (['atk', 'def'] as const);
  return valores.map((valor, i) => {
    const chave = chaves[i]!;
    // "Ban 1 Enemy" é do lado em que estamos; "Ban 1 <time>", do outro; "<jogador> OP" é o que ele jogou
    const doJogador = /.op$/.test(chave);
    const dono = doJogador || /^ban\d(?:enemy|inimigo)$/.test(chave) ? lado : /^ban\d./.test(chave) ? contra : null;
    // o "?" de um ban tem o seu símbolo; o do jogador é o da planilha
    if (dono) return valor.trim() && !(doJogador && valor.trim() === '?') ? <Operador operador={valor.trim()} lado={dono} /> : valor;
    if (chave === 'player') {
      const quem = jogadores.findIndex((nome) => nome.toLowerCase() === valor.trim().toLowerCase());
      if (quem < 0) return valor;
      return (
        <span className="com-foto">
          <AvatarDoJogador nome={jogadores[quem]!} indice={quem} tamanho="mini" />
          {valor}
        </span>
      );
    }
    if (!/^https?:\/\//.test(valor)) return valor;
    const url = linkSeguro(valor);
    return url ? <Ver url={url} rotulo={url} /> : valor;
  });
}

/** A aba crua: títulos e linhas com o número delas na planilha, sem as colunas vazias e sem as linhas ainda por jogar (só o número do round e as caixinhas desmarcadas). Mais novas primeiro. */
function lerCrua(tabela: TabelaCrua, escolhidas?: ReadonlySet<number>) {
  const [titulos = [], ...resto] = tabela.linhas;
  const usadas = titulos.map((titulo, c) => titulo.trim() !== '' || resto.some((l) => (l[c] ?? '').trim() !== ''));
  const colunas = usadas.flatMap((u, c) => (u ? [c] : []));
  const doNumero = titulos.findIndex((titulo) => /^round(number)?$/.test(chaveDoTitulo(titulo)));
  const escrita = (v: string, c: number) => c !== doNumero && !/^(false)?$/i.test(v.trim());
  const linhas: { linha: number; celulas: string[] }[] = [];
  for (let k = resto.length - 1; k >= 0; k--) {
    const linha = tabela.primeiraLinha + 1 + k;
    const l = resto[k]!;
    if ((escolhidas && !escolhidas.has(linha)) || !l.some(escrita)) continue;
    linhas.push({ linha, celulas: colunas.map((c) => l[c] ?? '') });
  }
  return { titulos: colunas.map((c) => titulos[c]!.replace(/\s+/g, ' ').trim()), linhas };
}

/** Uma tabela larga que rola de lado dentro do cartão. */
function Grade({ caixa, titulos, linhas }: { caixa: RefObject<HTMLDivElement | null>; titulos: readonly string[]; linhas: readonly { chave: number; celulas: readonly ReactNode[] }[] }) {
  return (
    <div className="rolagem crua" ref={caixa} tabIndex={0}>
      <table>
        <thead>
          <tr>
            {titulos.map((titulo, i) => (
              <th key={i} scope="col">
                {titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.chave}>
              {l.celulas.map((c, i) => (
                <td key={i}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
