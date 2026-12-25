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
  const { deFora, escolhidos, todos, umSo } = usePool();
  // com um mapa por vez há sempre um aberto: não é um filtro que se tira
  if (escolhidos.length) return { texto: escolhidos.length > NO_BOTAO ? t(F.nMapas, { n: escolhidos.length }) : escolhidos.join(', '), padrao: umSo };
  // sem nenhum mapa de fora, o pool são todos
  return { texto: t(todos || !deFora.length ? F.todosOsMapas : F.poolCompetitivo), padrao: !todos };
}

export function ListaDeMapas({ aoFechar }: { aoFechar?: () => void }) {
  const t = useT();
  const { mapas, deFora, escolhidos, todos, umSo, escolher } = usePool();
  const escolherEFechar = (nomes: readonly string[], comTodos: boolean) => {
    escolher(nomes, comTodos);
    aoFechar?.();
  };
  const juntos = (nome: string, ligado: boolean, comTodos: boolean) => (
    <button type="button" className={classes('adv-item', ligado && 'ligado')} aria-pressed={ligado} onClick={() => escolherEFechar([], comTodos)}>
      {nome}
    </button>
  );
  const nenhum = escolhidos.length === 0;
  if (umSo)
    return (
      <div className="adv mapas-lista um-so">
        {mapas.map((m) => (
          <button key={m} type="button" className={classes('adv-item', escolhidos.includes(m) && 'ligado')} aria-pressed={escolhidos.includes(m)} onClick={() => escolherEFechar([m], todos)}>
            <Miniatura mapa={m} tamanho="mini" />
            {m}
          </button>
        ))}
      </div>
    );
  return (
    <div className="adv mapas-lista">
      {deFora.length ? (
        <>
          {juntos(t(F.poolCompetitivo), nenhum && !todos, false)}
          {juntos(t(F.todosOsMapas), nenhum && todos, true)}
        </>
      ) : (
        juntos(t(F.todosOsMapas), nenhum, false)
      )}
      <ul>
        {mapas.map((m) => {
          const marcado = escolhidos.includes(m);
          return (
            <li key={m}>
              <Caixinha marcada={marcado} texto={m} imagem={<Miniatura mapa={m} tamanho="mini" />} aoMudar={() => escolher(marcado ? escolhidos.filter((x) => x !== m) : mapas.filter((x) => x === m || escolhidos.includes(x)), todos)} />
              {/* com outro mapa marcado: trocar para este de uma vez, sem desmarcar o outro */}
              {escolhidos.some((x) => x !== m) && (
                <button type="button" className="so-este" aria-label={t(F.soEsteMapa, { mapa: m })} onClick={() => escolherEFechar([m], todos)}>
                  {t(F.soEste)}
                </button>
              )}
            </li>
          );
        })}
      </ul>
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
