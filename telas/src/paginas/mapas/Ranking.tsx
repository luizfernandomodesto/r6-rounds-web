import { BarraWDL, Trilho } from '../../componentes/Barras';
import { classes } from '../../componentes/classes';
import { Miniatura } from '../../componentes/Miniatura';
import { escreverOrdem, lerOrdem, type Ordem } from '../../componentes/ordem';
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
import { MAIOR_WINRATE, OPK_AO_LADO, ordenarMapas, poucosRounds, type SetaDeOpk, type SetaDeWinrate, type SetaDosMapas, SETAS_DOS_MAPAS } from './contas';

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
};

type Numeros = 'winrate' | 'opk';
const NUMEROS = [
  { valor: 'winrate', nome: I.winrate },
  { valor: 'opk', nome: T.opk },
] as const satisfies readonly { valor: Numeros; nome: Texto }[];

const WINRATE_AO_LADO = Object.fromEntries(Object.entries(OPK_AO_LADO).map(([w, o]) => [o, w])) as Record<SetaDeOpk, SetaDeWinrate>;
const ehOpk = (id: string): id is SetaDeOpk => Object.hasOwn(WINRATE_AO_LADO, id);
const ehWinrate = (id: string): id is SetaDeWinrate => Object.hasOwn(OPK_AO_LADO, id);
const SEM_OPK = SETAS_DOS_MAPAS.filter((id) => !ehOpk(id));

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

/**
 * Todos os mapas do melhor para o pior, com o winrate e o OPK de cada um, no total e em cada lado. Onde as seis porcentagens não cabem,
 * dois botões em cima delas trocam o winrate pelo OPK. Com mapas marcados, os outros continuam no lugar deles, apagados: dá para ver em
 * que posição o marcado está e trocar de mapa num toque (pedido do analista).
 */
export function Ranking({ mapas, marcados, comOpk }: { mapas: readonly MapaNaLista[]; marcados: readonly string[]; comOpk: boolean }) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const { todos } = usePool();
  const { abre } = useVisao();
  const [pedida, mudarOrdem] = useFiltroDaPagina('ordm');
  const setas = comOpk ? SETAS_DOS_MAPAS : SEM_OPK;
  const ordem = lerOrdem(pedida, setas, MAIOR_WINRATE);
  const ordenar = (o: Ordem) => mudarOrdem(escreverOrdem(o) === escreverOrdem(MAIOR_WINRATE) ? '' : escreverOrdem(o));
  // na lista estreita, a coluna que manda na ordem está sempre à vista; na ordem do nome ou dos scrims, os números escolhidos vão no endereço
  const [escolhidos, escolher] = useFiltroDaPagina('num');
  const semNumeros = (id: string) => !ehOpk(id) && !ehWinrate(id);
  const aVista: Numeros = comOpk && (ehOpk(ordem.id) || (semNumeros(ordem.id) && escolhidos === 'opk')) ? 'opk' : 'winrate';
  const mostrar = (numeros: Numeros, o: Ordem) => {
    escolher(numeros === 'opk' && semNumeros(o.id) ? 'opk' : '');
    ordenar(o);
  };
  const trocar = (numeros: Numeros) => {
    if (numeros === 'opk' && ehWinrate(ordem.id)) mostrar(numeros, { ...ordem, id: OPK_AO_LADO[ordem.id] });
    else if (numeros === 'winrate' && ehOpk(ordem.id)) mostrar(numeros, { ...ordem, id: WINRATE_AO_LADO[ordem.id] });
    else mostrar(numeros, ordem);
  };
  const n = MINIMO_DE_ROUNDS_DO_MAPA;
  const lado = { atk: I.atq, atkOpk: I.atq, def: I.def, defOpk: I.def }[ordem.id];
  const [noTotal, noLado] = ehOpk(ordem.id) ? [T.poucosDuelos, T.poucosDuelosNoLado] : [I.abaixoDoMinimo, I.poucosNoLado];
  const poucos = lado ? t(noLado, { n, lado: t(lado) }) : t(noTotal, { n });
  // o mesmo que marcar o mapa no filtro; tocar no único marcado desmarca, e a tela volta a todos
  const deUm = abre(CAMINHOS.mapas) ? CAMINHOS.mapas : CAMINHOS.todosOsMapas;
  const para = (mapa: string, marcado: boolean) => (marcado && marcados.length === 1 ? CAMINHOS.todosOsMapas + comMapas(busca, [], todos) : deUm + comMapas(busca, [mapa], todos));
  return (
    <section className="cartao g-rank">
      <div className="cab">
        <h2>{t(I.mapasPorWinrate)}</h2>
      </div>
      <div className={classes('rk-lista', comOpk && 'com-opk', `ve-${aVista}`)}>
        <TitulosComSeta
          classe="rk-titulos"
          antes={
            comOpk ? (
              <Seg classe="rk-troca" rotulo={t(T.numerosNaLista)} valor={aVista} aoMudar={trocar} opcoes={NUMEROS.map((x) => ({ valor: x.valor, nome: t(x.nome) }))} />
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
                <span className="rk-win">
                  <span className="so-leitor">{t(T.winrateGeral)} </span>
                  <b className={classes('rk-pct', m.scrims > 0 && !poucosRounds(m, 'winrate') ? (m.winrate >= 0.5 ? 'bom' : 'ruim') : 'fraco')}>{m.scrims > 0 ? porCento(m.winrate, 0, lingua) : '-'}</b>
                </span>
                {comOpk && <DoOpk seta="opk" taxa={m.duelos.geral} poucos={poucosRounds(m, 'opk')} />}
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
