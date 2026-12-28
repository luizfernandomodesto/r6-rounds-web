import { Trilho } from '../../componentes/Barras';
import { Dobra } from '../../componentes/Dobra';
import { IconeLocal } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { classes } from '../../componentes/classes';
import { escreverOrdem, lerOrdem } from '../../componentes/ordem';
import { TitulosComSeta, type TituloComSeta } from '../../componentes/TitulosComSeta';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { numero } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { jogadores as T } from '../../textos/jogadores';
import { vods as V } from '../../textos/vods';
import { type LadoDaTela, LADOS_DO_RATING, type LadoDoRating, maiorRating, type MapaDoJogador, ordenarPorRating, SETAS_DO_RATING } from './contas';

const DE_RATING = { ascending: T.menorPrimeiro, descending: T.maiorPrimeiro } as const;
const TITULOS: Record<'mapa' | LadoDoRating, TituloComSeta> = {
  mapa: { nome: V.mapa, sentidos: { ascending: V.aZ, descending: V.zA }, texto: true },
  atk: { nome: T.ratingAtaque, sentidos: DE_RATING },
  def: { nome: T.ratingDefesa, sentidos: DE_RATING },
  geral: { nome: T.ratingGeral, sentidos: DE_RATING },
};

interface Props {
  mapas: readonly MapaDoJogador[];
  marcados: readonly string[];
  lado: LadoDaTela;
  /** A ordem escrita no endereço; "" = a de sempre. */
  pedida: string;
  aoOrdenar: (ordem: string) => void;
}

/**
 * O Rating dele em cada mapa, no ataque, na defesa e no total, todos à vista; a marca em cada barra é a do time (a média dos jogadores) no
 * mesmo mapa e lado. Cada título ordena a lista (pedido do analista). Tocar no mapa leva à tela dele. Com mapas marcados no filtro, os
 * outros continuam no lugar deles, apagados, como na lista de Maps; com um lado, os Ratings que não são dele.
 */
export function PorMapa({ mapas, marcados, lado, pedida, aoOrdenar }: Props) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const nomes = marcados.map((m) => m.toLowerCase());
  const marcado = (m: MapaDoJogador) => nomes.includes(m.mapa.toLowerCase());
  const fora = (m: MapaDoJogador) => nomes.length > 0 && !marcado(m);
  const deSempre = maiorRating(lado);
  const ordem = lerOrdem(pedida, SETAS_DO_RATING, deSempre);
  const max = Math.max(0.01, ...mapas.flatMap((m) => LADOS_DO_RATING.flatMap((x) => [m[x].rating ?? 0, m[x].time]))) * 1.04;
  const doFiltro = lado || 'geral';
  const primeiro = ordenarPorRating(mapas, deSempre).find((m) => !fora(m) && m[doFiltro].rating !== null);
  return (
    <Dobra
      classe="g-pormapa"
      titulo={t(T.porMapa)}
      icone={<IconeLocal />}
      resumo={primeiro ? t(T.melhorE, { mapa: primeiro.mapa, v: numero(primeiro[doFiltro].rating!, 2, lingua) }) : t(T.semRounds)}
    >
      {mapas.length === 0 ? (
        <p className="sem-grafico">{t(T.semRounds)}</p>
      ) : (
        <div className={classes('pm-lista', lado && `so-${lado}`)}>
          <TitulosComSeta
            classe="pm-titulos"
            setas={SETAS_DO_RATING}
            titulos={TITULOS}
            ordem={ordem}
            aoOrdenar={(o) => aoOrdenar(escreverOrdem(o) === escreverOrdem(deSempre) ? '' : escreverOrdem(o))}
          />
          <ol className="por-mapa">
            {ordenarPorRating(mapas, ordem).map((m) => (
              <li key={m.mapa} className={classes(fora(m) && 'apagado')}>
                <Link para={enderecoCom(CAMINHOS.mapas, busca, { mapa: m.mapa })} aria-current={marcado(m) || undefined}>
                  <Miniatura mapa={m.mapa} />
                  <strong className="pm-nome">{m.mapa}</strong>
                  {LADOS_DO_RATING.map((x) => {
                    const { rating, time } = m[x];
                    const cor = x !== 'geral' ? x : rating !== null && rating >= time ? 'bom' : 'ruim';
                    return (
                      <span key={x} className={`pm-num ${x}`}>
                        <span className="so-leitor">{t(TITULOS[x].nome)} </span>
                        <b className={x === 'geral' && rating !== null ? cor : undefined}>{rating === null ? '-' : numero(rating, 2, lingua)}</b>
                        <span className="pm-barra">
                          <Trilho valor={(rating ?? 0) / max} cor={cor} />
                          {rating !== null && <u style={{ left: `${((time / max) * 100).toFixed(1)}%` }} />}
                        </span>
                      </span>
                    );
                  })}
                </Link>
              </li>
            ))}
          </ol>
          <p className="nota">
            <span className="risco-leg">{t(T.mediaDoTime)}</span>
          </p>
        </div>
      )}
    </Dobra>
  );
}
