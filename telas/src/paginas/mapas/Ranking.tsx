import { BarraWDL, Trilho } from '../../componentes/Barras';
import { classes } from '../../componentes/classes';
import { Miniatura } from '../../componentes/Miniatura';
import { escreverOrdem, lerOrdem } from '../../componentes/ordem';
import { TitulosComSeta, type TituloComSeta } from '../../componentes/TitulosComSeta';
import { CAMINHOS } from '../../nucleo/destinos';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { comMapas } from '../../nucleo/pool';
import { Link, useEndereco } from '../../nucleo/rota';
import { useFiltroDaPagina } from '../../nucleo/useFiltros';
import { usePool } from '../../nucleo/usePool';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { tabelas } from '../../textos/tabelas';
import { vods as V } from '../../textos/vods';
import { MINIMO_DE_ROUNDS_DO_MAPA, type MapaNaLista, type Taxa } from '../inicio/contas';
import { MAIOR_WINRATE, ordenarMapas, poucosRounds, type SetaDosMapas, SETAS_DOS_MAPAS } from './contas';

const DE_WINRATE = { ascending: T.menorPrimeiro, descending: T.maiorPrimeiro } as const;
const TITULOS: Record<SetaDosMapas, TituloComSeta> = {
  mapa: { nome: V.mapa, sentidos: { ascending: V.aZ, descending: V.zA }, texto: true },
  scrims: { nome: tabelas.scrims, sentidos: { ascending: T.menosScrims, descending: T.maisScrims } },
  atk: { nome: T.winrateAtaque, curto: I.atq, sentidos: DE_WINRATE },
  def: { nome: T.winrateDefesa, curto: I.def, sentidos: DE_WINRATE },
  winrate: { nome: T.winrateGeral, curto: I.geral, sentidos: DE_WINRATE },
};

/** O winrate de rounds de um lado; sem nenhum round dele, um traço. */
function DoLado({ lado, taxa, poucos }: { lado: 'atk' | 'def'; taxa: Taxa; poucos: boolean }) {
  const t = useT();
  const { lingua } = useLingua();
  return (
    <span className={classes('rk-lado', lado, poucos && 'fraco')} title={taxa.n > 0 ? t(I.deRounds, { w: taxa.w, n: taxa.n }) : undefined}>
      <span className="so-leitor">{t(lado === 'atk' ? T.winrateAtaque : T.winrateDefesa)} </span>
      <b>{taxa.n > 0 ? porCento(taxa.valor, 0, lingua) : '-'}</b>
      {taxa.n > 0 ? <Trilho valor={taxa.valor} cor={lado} /> : <span className="trilho" />}
    </span>
  );
}

/**
 * Todos os mapas do melhor para o pior, com o winrate de cada um, no total e em cada lado. Com mapas marcados, os outros continuam no lugar
 * deles, apagados: dá para ver em que posição o marcado está e trocar de mapa num toque (pedido do analista).
 */
export function Ranking({ mapas, marcados }: { mapas: readonly MapaNaLista[]; marcados: readonly string[] }) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const { todos } = usePool();
  const { abre } = useVisao();
  const [pedida, mudarOrdem] = useFiltroDaPagina('ordm');
  const ordem = lerOrdem(pedida, SETAS_DOS_MAPAS, MAIOR_WINRATE);
  const n = MINIMO_DE_ROUNDS_DO_MAPA;
  const poucos = ordem.id === 'atk' || ordem.id === 'def' ? t(I.poucosNoLado, { n, lado: t(ordem.id === 'atk' ? I.atq : I.def) }) : t(I.abaixoDoMinimo, { n });
  // o mesmo que marcar o mapa no filtro; tocar no único marcado desmarca, e a tela volta a todos
  const deUm = abre(CAMINHOS.mapas) ? CAMINHOS.mapas : CAMINHOS.todosOsMapas;
  const para = (mapa: string, marcado: boolean) => (marcado && marcados.length === 1 ? CAMINHOS.todosOsMapas + comMapas(busca, [], todos) : deUm + comMapas(busca, [mapa], todos));
  return (
    <section className="cartao g-rank">
      <div className="cab">
        <h2>{t(I.mapasPorWinrate)}</h2>
      </div>
      <div className="rk-lista">
        <TitulosComSeta
          classe="rk-titulos"
          antes={
            <span className="rk-grupo" aria-hidden="true">
              {t(I.winrate)}
            </span>
          }
          setas={SETAS_DOS_MAPAS}
          titulos={TITULOS}
          ordem={ordem}
          aoOrdenar={(o) => mudarOrdem(escreverOrdem(o) === escreverOrdem(MAIOR_WINRATE) ? '' : escreverOrdem(o))}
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
                <DoLado lado="def" taxa={m.def} poucos={poucosRounds(m, 'def')} />
                <span className="so-leitor">{t(T.winrateGeral)} </span>
                <b className={classes('rk-pct', m.scrims > 0 && !poucosRounds(m, 'winrate') ? (m.winrate >= 0.5 ? 'bom' : 'ruim') : 'fraco')}>{m.scrims > 0 ? porCento(m.winrate, 0, lingua) : '-'}</b>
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
