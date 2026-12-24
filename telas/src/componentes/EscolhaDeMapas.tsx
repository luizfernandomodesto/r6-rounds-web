/** O filtro de mapas: o pool competitivo (o padrão), todos, ou um ou mais escolhidos nas caixinhas. */
import { useT } from '../nucleo/lingua';
import { usePool } from '../nucleo/usePool';
import { filtros as F } from '../textos/filtros';
import { Caixinha } from './Caixinha';
import { classes } from './classes';
import { IconeChevron } from './Icones';
import { Miniatura } from './Miniatura';
import { useBalao } from './useBalao';

/** Até quantos nomes cabem no botão antes de "3 maps". */
const NO_BOTAO = 2;

/** "Competitive pool", "All maps", "Labs, Lair" ou "3 maps"; `padrao` = nada foi mudado. */
export function useMapasEmPalavras(): { texto: string; padrao: boolean } {
  const t = useT();
  const { deFora, escolhidos, todos } = usePool();
  if (escolhidos.length) return { texto: escolhidos.length > NO_BOTAO ? t(F.nMapas, { n: escolhidos.length }) : escolhidos.join(', '), padrao: false };
  // sem nenhum mapa de fora, o pool são todos
  return { texto: t(todos || !deFora.length ? F.todosOsMapas : F.poolCompetitivo), padrao: !todos };
}

export function ListaDeMapas({ aoFechar }: { aoFechar?: () => void }) {
  const t = useT();
  const { mapas, deFora, escolhidos, todos, varios, escolher } = usePool();
  const umSo = (nome: string, ligado: boolean, comTodos: boolean) => (
    <button
      type="button"
      className={classes('adv-item', ligado && 'ligado')}
      aria-pressed={ligado}
      onClick={() => {
        escolher([], comTodos);
        aoFechar?.();
      }}
    >
      {nome}
    </button>
  );
  const nenhum = escolhidos.length === 0;
  return (
    <div className="adv mapas-lista">
      {deFora.length ? (
        <>
          {umSo(t(F.poolCompetitivo), nenhum && !todos, false)}
          {umSo(t(F.todosOsMapas), nenhum && todos, true)}
        </>
      ) : (
        umSo(t(F.todosOsMapas), nenhum, false)
      )}
      {varios && (
        <ul>
          {mapas.map((m) => {
            const marcado = escolhidos.includes(m);
            return (
              <li key={m}>
                <Caixinha marcada={marcado} texto={m} imagem={<Miniatura mapa={m} tamanho="mini" />} aoMudar={() => escolher(marcado ? escolhidos.filter((x) => x !== m) : mapas.filter((x) => x === m || escolhidos.includes(x)), todos)} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** No computador: um botão que abre a lista num balão. */
export function EscolhaDeMapas() {
  const t = useT();
  const { mapas } = usePool();
  const { texto, padrao } = useMapasEmPalavras();
  const { aberto, alternar, fechar, caixa, botao } = useBalao<HTMLSpanElement>();
  if (!mapas.length) return null;
  return (
    <span className="escolha adv-escolha mapas-escolha" ref={caixa}>
      <button type="button" ref={botao} className={classes('escolha-bt', !padrao && 'ligado')} aria-expanded={aberto} aria-label={`${t(F.mapas)}: ${texto}`} onClick={alternar}>
        <span>{texto}</span>
        <IconeChevron />
      </button>
      {aberto && (
        <div className="balao">
          <ListaDeMapas aoFechar={fechar} />
        </div>
      )}
    </span>
  );
}
