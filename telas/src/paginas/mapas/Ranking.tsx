import { BarraWDL, Trilho } from '../../componentes/Barras';
import { classes } from '../../componentes/classes';
import { Miniatura } from '../../componentes/Miniatura';
import { escreverOrdem, lerOrdem, type Ordem } from '../../componentes/ordem';
import { Par } from '../../componentes/Par';
import { Seg } from '../../componentes/Seg';
import { TitulosComSeta, type TituloComSeta } from '../../componentes/TitulosComSeta';
import { CAMINHOS } from '../../nucleo/destinos';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { comMapas } from '../../nucleo/pool';
import { Link, useEndereco } from '../../nucleo/rota';
import { useFiltroDaPagina } from '../../nucleo/useFiltros';
import { usePool } from '../../nucleo/usePool';
import { useVisao } from '../../nucleo/visao';
import { conversao as C } from '../../textos/conversao';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { tabelas } from '../../textos/tabelas';
import type { Texto } from '../../textos/tipos';
import { vods as V } from '../../textos/vods';
import { MINIMO_DE_ROUNDS_DO_MAPA, type MapaNaLista, type Taxa } from '../inicio/contas';
import { MAIOR_WINRATE, OPK_AO_LADO, ordenarMapas, poucosRounds, type SetaDeDuelo, type SetaDeOpk, type SetaDeWinrate, type SetaDosMapas, SETAS_DOS_MAPAS } from './contas';

const DE_WINRATE = { ascending: T.menorPrimeiro, descending: T.maiorPrimeiro } as const;
const DE_OPK = { ascending: T.menosOpk, descending: T.maisOpk } as const;
const TITULOS: Record<SetaDosMapas, TituloComSeta> = {
  mapa: { nome: V.mapa, sentidos: { ascending: V.aZ, descending: V.zA }, texto: true },
  scrims: { nome: tabelas.scrims, sentidos: { ascending: T.menosScrims, descending: T.maisScrims } },
  atk: { nome: T.winrateAtaque, curto: I.atq, sentidos: DE_WINRATE },
  atkOpk: { nome: T.opkAtaque, curto: I.atq, explica: C.deOpkExplica, sentidos: DE_OPK },
  def: { nome: T.winrateDefesa, curto: I.def, sentidos: DE_WINRATE },
  defOpk: { nome: T.opkDefesa, curto: I.def, explica: C.deOpkExplica, sentidos: DE_OPK },
  winrate: { nome: T.winrateGeral, curto: I.geral, sentidos: DE_WINRATE },
  opk: { nome: T.opkGeral, curto: I.geral, explica: C.deOpkExplica, sentidos: DE_OPK },
  comOpk: { nome: T.winrateComOpk, explica: T.comOpkExplica, sentidos: DE_WINRATE },
  comOpd: { nome: T.winrateComOpd, explica: T.comOpdExplica, sentidos: DE_WINRATE },
};

type Numeros = 'winrate' | 'opk' | 'duelo';
const NUMEROS: readonly { valor: Numeros; nome: Texto }[] = [
  { valor: 'winrate', nome: I.winrate },
  { valor: 'opk', nome: T.opk },
  { valor: 'duelo', nome: T.comOpkOuOpd },
];

const WINRATE_AO_LADO = Object.fromEntries(Object.entries(OPK_AO_LADO).map(([w, o]) => [o, w])) as Record<SetaDeOpk, SetaDeWinrate>;
const ehOpk = (id: string): id is SetaDeOpk => Object.hasOwn(WINRATE_AO_LADO, id);
const ehWinrate = (id: string): id is SetaDeWinrate => Object.hasOwn(OPK_AO_LADO, id);
const DE_DUELO = { comOpk: 'opk', comOpd: 'opd' } as const satisfies Record<SetaDeDuelo, keyof MapaNaLista['porDuelo']>;
const ehDeDuelo = (id: string): id is SetaDeDuelo => Object.hasOwn(DE_DUELO, id);
/** De quais números é a coluna; a do nome e a dos scrims não são de nenhum. */
const numerosDa = (id: string): Numeros | null => (ehOpk(id) ? 'opk' : ehDeDuelo(id) ? 'duelo' : ehWinrate(id) ? 'winrate' : null);

/** O winrate de rounds de um lado; sem nenhum round dele, um traço. */
function DoLado({ lado, taxa, poucos }: { lado: 'atk' | 'def'; taxa: Taxa; poucos: boolean }) {
  const t = useT();
  const { lingua } = useLingua();
  return (
    <span className={classes('rk-lado rk-win', lado, poucos && 'fraco')} title={taxa.n > 0 ? t(I.deRounds, { w: taxa.w, n: taxa.n }) : undefined}>
      <span className="so-leitor">{t(TITULOS[lado].nome)} </span>
      <b>{taxa.n > 0 ? porCento(taxa.valor, 0, lingua) : '-'}</b>
      {taxa.n > 0 ? <Trilho valor={taxa.valor} cor={lado} /> : <span className="trilho" />}
    </span>
  );
}

/** A porcentagem dos primeiros duelos ganhos e, embaixo, quantos foram (o OPK); sem nenhum primeiro duelo, um traço. */
function DoOpk({ seta, taxa, poucos }: { seta: SetaDeOpk; taxa: Taxa; poucos: boolean }) {
  const t = useT();
  const { lingua } = useLingua();
  return (
    <span className={classes(`rk-lado rk-opk o-${seta}`, poucos && 'fraco')} title={taxa.n > 0 ? t(T.opkEOpd, { opk: taxa.w, opd: taxa.n - taxa.w }) : undefined}>
      <span className="so-leitor">{t(TITULOS[seta].nome)} </span>
      <b>{taxa.n > 0 ? porCento(taxa.valor, 0, lingua) : '-'}</b>
      {taxa.n > 0 && (
        <small>
          {taxa.w}
          <span> {t(T.opk)}</span>
        </small>
      )}
    </span>
  );
}

/** O winrate dos rounds com OPK, ou com OPD, e embaixo os ganhos e os perdidos; sem nenhum round assim, um traço. */
function ComDuelo({ seta, taxa, poucos }: { seta: SetaDeDuelo; taxa: Taxa; poucos: boolean }) {
  const t = useT();
  const { lingua } = useLingua();
  return (
    <span className={classes(`rk-lado rk-duelo o-${seta}`, poucos && 'fraco')} title={taxa.n > 0 ? t(I.deRounds, { w: taxa.w, n: taxa.n }) : undefined}>
      <span className="so-leitor">{t(TITULOS[seta].nome)} </span>
      <b>{taxa.n > 0 ? porCento(taxa.valor, 0, lingua) : '-'}</b>
      {taxa.n > 0 && (
        <small>
          <Par ganhos={taxa.w} perdidos={taxa.n - taxa.w} />
        </small>
      )}
    </span>
  );
}

/**
 * Todos os mapas do melhor para o pior, com o winrate e o OPK de cada um, no total e em cada lado, e o winrate com OPK e com OPD. Onde
 * todas as porcentagens não cabem, os botões em cima delas trocam uns números pelos outros. Com mapas marcados, os outros continuam no
 * lugar deles, apagados: dá para ver em que posição o marcado está e trocar de mapa num toque (pedido do analista).
 */
export function Ranking({ mapas, marcados, de }: { mapas: readonly MapaNaLista[]; marcados: readonly string[]; de: 'mapas' | 'geral' }) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const { todos } = usePool();
  const { abre, ve } = useVisao();
  const [pedida, mudarOrdem] = useFiltroDaPagina('ordm');
  const [comOpk, comDuelo] = [ve(`${de}.rankingOpk`), ve(`${de}.duelos`)];
  const temNumeros = (n: Numeros | null) => (n === 'opk' ? comOpk : n === 'duelo' ? comDuelo : true);
  const setas = SETAS_DOS_MAPAS.filter((id) => temNumeros(numerosDa(id)));
  const opcoes = NUMEROS.filter((x) => temNumeros(x.valor));
  const ordem = lerOrdem(pedida, setas, MAIOR_WINRATE);
  const ordenar = (o: Ordem) => mudarOrdem(escreverOrdem(o) === escreverOrdem(MAIOR_WINRATE) ? '' : escreverOrdem(o));
  // na lista estreita, a coluna que manda na ordem está sempre à vista; na ordem do nome ou dos scrims, os números escolhidos vão no endereço
  const [escolhidos, escolher] = useFiltroDaPagina('num');
  const aVista = numerosDa(ordem.id) ?? opcoes.find((x) => x.valor === escolhidos)?.valor ?? 'winrate';
  const mostrar = (numeros: Numeros, o: Ordem) => {
    escolher(numeros === 'winrate' || numerosDa(o.id) ? '' : numeros);
    ordenar(o);
  };
  // a ordem continua no mesmo lado: do winrate do ataque para o OPK do ataque
  const trocar = (numeros: Numeros) => {
    if (numeros === numerosDa(ordem.id) || !numerosDa(ordem.id)) return mostrar(numeros, ordem);
    if (numeros === 'duelo') return mostrar(numeros, { ...ordem, id: 'comOpk' });
    const doWinrate = ehOpk(ordem.id) ? WINRATE_AO_LADO[ordem.id] : ehWinrate(ordem.id) ? ordem.id : 'winrate';
    mostrar(numeros, { ...ordem, id: numeros === 'opk' ? OPK_AO_LADO[doWinrate] : doWinrate });
  };
  const n = MINIMO_DE_ROUNDS_DO_MAPA;
  const lado = { atk: I.atq, atkOpk: I.atq, def: I.def, defOpk: I.def }[ordem.id];
  const [noTotal, noLado] = ehOpk(ordem.id) ? [T.poucosDuelos, T.poucosDuelosNoLado] : [I.abaixoDoMinimo, I.poucosNoLado];
  const poucos = ehDeDuelo(ordem.id) ? t(ordem.id === 'comOpk' ? T.poucosComOpk : T.poucosComOpd, { n }) : lado ? t(noLado, { n, lado: t(lado) }) : t(noTotal, { n });
  // o mesmo que marcar o mapa no filtro; tocar no único marcado desmarca, e a tela volta a todos
  const deUm = abre(CAMINHOS.mapas) ? CAMINHOS.mapas : CAMINHOS.todosOsMapas;
  const para = (mapa: string, marcado: boolean) => (marcado && marcados.length === 1 ? CAMINHOS.todosOsMapas + comMapas(busca, [], todos) : deUm + comMapas(busca, [mapa], todos));
  return (
    <section className="cartao g-rank">
      <div className="cab">
        <h2>{t(I.mapasPorWinrate)}</h2>
      </div>
      <div className={classes('rk-lista', comOpk && 'com-opk', comDuelo && 'com-duelo', `ve-${aVista}`)}>
        <TitulosComSeta
          classe="rk-titulos"
          antes={
            opcoes.length > 1 ? (
              <Seg classe="rk-troca" rotulo={t(T.numerosNaLista)} valor={aVista} aoMudar={trocar} opcoes={opcoes.map((x) => ({ valor: x.valor, nome: t(x.nome) }))} />
            ) : (
              <span className="rk-grupo" aria-hidden="true">
                {t(I.winrate)}
              </span>
            )
          }
          setas={setas}
          titulos={TITULOS}
          ordem={ordem}
          aoOrdenar={(o) => mostrar(aVista, o)}
        />
        <ol>
          {ordenarMapas(mapas, ordem).map((m) => {
            const marcado = marcados.some((x) => x.toLowerCase() === m.mapa.toLowerCase());
            const jogados = m.vitorias + m.empates + m.derrotas;
            const placar = m.scrims > 0 ? t(I.ved, { w: m.vitorias, d: m.empates, l: m.derrotas }) : t(I.scrims, { n: 0 });
            const cor = m.scrims > 0 && !poucosRounds(m, 'winrate') ? (m.winrate >= 0.5 ? 'bom' : 'ruim') : undefined;
            const linha = (
              <>
                <Miniatura mapa={m.mapa} />
                <span className="rk-nome">
                  <strong>{m.mapa}</strong>
                  <span className="rk-ved">{placar}</span>
                  {poucosRounds(m, ordem.id) && <em>{poucos}</em>}
                </span>
                <span className="rk-scrims">
                  <span>{placar}</span>
                  {jogados > 0 ? <BarraWDL w={m.vitorias} d={m.empates} l={m.derrotas} total={m.scrims} /> : <span className="wdl-barra" />}
                </span>
                <DoLado lado="atk" taxa={m.atk} poucos={poucosRounds(m, 'atk')} />
                {comOpk && <DoOpk seta="atkOpk" taxa={m.duelos.atk} poucos={poucosRounds(m, 'atkOpk')} />}
                <DoLado lado="def" taxa={m.def} poucos={poucosRounds(m, 'def')} />
                {comOpk && <DoOpk seta="defOpk" taxa={m.duelos.def} poucos={poucosRounds(m, 'defOpk')} />}
                <span className="rk-lado rk-win geral">
                  <span className="so-leitor">{t(T.winrateGeral)} </span>
                  <b className={classes('rk-pct', cor ?? 'fraco')}>{m.scrims > 0 ? porCento(m.winrate, 0, lingua) : '-'}</b>
                  {m.scrims > 0 ? <Trilho valor={m.winrate} cor={cor} /> : <span className="trilho" />}
                </span>
                {comOpk && <DoOpk seta="opk" taxa={m.duelos.geral} poucos={poucosRounds(m, 'opk')} />}
                {comDuelo && <ComDuelo seta="comOpk" taxa={m.porDuelo.opk.geral} poucos={poucosRounds(m, 'comOpk')} />}
                {comDuelo && <ComDuelo seta="comOpd" taxa={m.porDuelo.opd.geral} poucos={poucosRounds(m, 'comOpd')} />}
              </>
            );
            return (
              <li key={m.mapa} className={classes(marcados.length > 0 && !marcado && 'apagado')}>
                {m.scrims > 0 ? (
                  <Link className="rk-linha" parada para={para(m.mapa, marcado)} aria-current={marcado || undefined}>
                    {linha}
                  </Link>
                ) : (
                  <span className="rk-linha" aria-current={marcado || undefined}>
                    {linha}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
